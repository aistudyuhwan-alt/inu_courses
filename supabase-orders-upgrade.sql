BEGIN;

ALTER TABLE public.orders
  ADD COLUMN created_at timestamptz,
  ADD COLUMN order_number text,
  ADD COLUMN total_courses int4,
  ADD COLUMN cancelled_at timestamptz;

ALTER TABLE public.order_items
  ADD COLUMN course_division text,
  ADD COLUMN course_area text,
  ADD COLUMN course_schedule text,
  ADD COLUMN unit_price numeric;

-- Removing a catalog course must preserve the historical order item and its snapshot.
ALTER TABLE public.order_items
  ALTER COLUMN course_id DROP NOT NULL,
  DROP CONSTRAINT order_items_course_id_fkey,
  ADD CONSTRAINT order_items_course_id_fkey
    FOREIGN KEY (course_id) REFERENCES public.courses("순번") ON DELETE SET NULL;

-- Keep ordered_at for the existing order-history page.
UPDATE public.orders AS orders
SET created_at = orders.ordered_at,
    order_number = 'INU-' ||
      to_char(orders.ordered_at AT TIME ZONE 'Asia/Seoul', 'YYYYMMDD') ||
      '-' || replace(orders.id::text, '-', ''),
    total_courses = (
      SELECT count(*)::int4
      FROM public.order_items AS items
      WHERE items.order_id = orders.id
    );

ALTER TABLE public.orders
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN order_number SET DEFAULT (
    'INU-' || to_char(now() AT TIME ZONE 'Asia/Seoul', 'YYYYMMDD') ||
    '-' || replace(gen_random_uuid()::text, '-', '')
  ),
  ALTER COLUMN order_number SET NOT NULL,
  ALTER COLUMN total_courses SET NOT NULL,
  ADD CONSTRAINT orders_order_number_unique UNIQUE (order_number),
  ADD CONSTRAINT orders_total_courses_nonnegative CHECK (total_courses >= 0),
  ADD CONSTRAINT orders_total_credits_nonnegative CHECK (total_credits >= 0),
  ADD CONSTRAINT orders_total_price_nonnegative CHECK (total_price >= 0),
  ADD CONSTRAINT orders_status_valid CHECK (status IN ('completed', 'cancelled'));

CREATE INDEX orders_user_id_created_at_idx
  ON public.orders (user_id, created_at DESC);
CREATE INDEX orders_created_at_idx
  ON public.orders (created_at DESC);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.orders TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.order_items TO anon, authenticated;

CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

-- Replace existing policies on orders so no legacy permissive policy can expose other users' rows.
DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.orders', existing_policy.policyname);
  END LOOP;
END;
$$;

CREATE POLICY "Read own orders"
  ON public.orders FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Read order items for owned orders"
  ON public.order_items AS RESTRICTIVE FOR SELECT TO PUBLIC
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_items.order_id
        AND orders.user_id = (SELECT auth.uid())
    )
  );

CREATE FUNCTION public.order_history_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'orders', count(*),
    'completed_orders', count(*) FILTER (WHERE status = 'completed'),
    'cancelled_orders', count(*) FILTER (WHERE status = 'cancelled'),
    'enrolled_course_ids', coalesce((
      SELECT jsonb_agg(DISTINCT items.course_id ORDER BY items.course_id)
      FROM public.order_items AS items
      JOIN public.orders AS enrolled ON enrolled.id = items.order_id
      WHERE enrolled.user_id = (SELECT auth.uid())
        AND enrolled.status = 'completed'
        AND items.course_id IS NOT NULL
    ), '[]'::jsonb),
    'courses', coalesce(sum(total_courses) FILTER (WHERE status = 'completed'), 0),
    'credits', coalesce(sum(total_credits) FILTER (WHERE status = 'completed'), 0),
    'price', coalesce(sum(total_price) FILTER (WHERE status = 'completed'), 0)
  )
  FROM public.orders
  WHERE user_id = (SELECT auth.uid())
$$;

REVOKE ALL ON FUNCTION public.order_history_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_history_summary() TO authenticated;

CREATE FUNCTION public.prevent_completed_course_cart_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Cart owner does not match the session' USING ERRCODE = '42501';
  END IF;

  -- Serialize cart inserts with checkout and cancellation for the same account.
  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || NEW.user_id::text, 0));

  IF EXISTS (
    SELECT 1
    FROM public.orders AS orders
    JOIN public.order_items AS items ON items.order_id = orders.id
    WHERE orders.user_id = NEW.user_id
      AND orders.status = 'completed'
      AND items.course_id = NEW.course_id
  ) THEN
    RAISE EXCEPTION 'Course has a completed enrollment' USING ERRCODE = 'PT409';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_completed_course_cart_insert() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER prevent_completed_course_cart_insert
  BEFORE INSERT ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.prevent_completed_course_cart_insert();

CREATE FUNCTION public.create_order_from_cart()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  customer_id uuid := auth.uid();
  claimed_cart_ids uuid[];
  result jsonb;
BEGIN
  IF customer_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || customer_id::text, 0));

  SELECT array_agg(cart.id) INTO claimed_cart_ids
  FROM (
    SELECT id FROM public.cart_items WHERE user_id = customer_id FOR UPDATE
  ) AS cart;

  IF claimed_cart_ids IS NULL THEN
    RAISE EXCEPTION 'Cart is empty' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.orders AS orders
    JOIN public.order_items AS items ON items.order_id = orders.id
    JOIN public.cart_items AS cart ON cart.course_id = items.course_id
    WHERE orders.user_id = customer_id
      AND orders.status = 'completed'
      AND cart.id = ANY (claimed_cart_ids)
  ) THEN
    RAISE EXCEPTION 'Cart contains a completed enrollment' USING ERRCODE = 'PT409';
  END IF;

  WITH selected_courses AS MATERIALIZED (
    SELECT cart.course_id,
           coalesce(nullif(courses."교과목명", ''), '과목명 미정') AS course_name,
           coalesce(nullif(courses."담당교수", ''), '미정') AS professor,
           nullif(btrim(courses."이수구분"), '') AS course_division,
           nullif(btrim(courses."이수영역"), '') AS course_area,
           coalesce(
             nullif(btrim(courses."시간표(시간)"), ''),
             nullif(btrim(courses."시간표(교시)"), '')
           ) AS course_schedule,
           nullif(btrim(courses."단가"::text), '')::numeric AS unit_price,
           nullif(btrim(courses."학점"::text), '')::int4 AS credits,
           nullif(btrim(courses."수강가격"::text), '')::int8 AS price
    FROM public.cart_items AS cart
    JOIN public.courses AS courses ON courses."순번" = cart.course_id
    WHERE cart.id = ANY (claimed_cart_ids)
  ),
  new_order AS (
    INSERT INTO public.orders (user_id, total_courses, total_credits, total_price)
    SELECT customer_id, count(*)::int4, sum(credits)::int4, sum(price)::int8
    FROM selected_courses
    HAVING count(*) = cardinality(claimed_cart_ids)
       AND bool_and(credits IS NOT NULL AND credits >= 0 AND price IS NOT NULL AND price >= 0)
    RETURNING id, order_number
  ),
  new_items AS (
    INSERT INTO public.order_items (
      order_id, course_id, course_name, professor, credits, price,
      course_division, course_area, course_schedule, unit_price
    )
    SELECT new_order.id, course_id, course_name, professor, credits, price,
           course_division, course_area, course_schedule, unit_price
    FROM selected_courses CROSS JOIN new_order
  )
  SELECT jsonb_build_object(
    'order_id', id,
    'order_number', order_number,
    'cart_item_ids', claimed_cart_ids
  ) INTO result
  FROM new_order;

  IF result IS NULL THEN
    RAISE EXCEPTION 'Course information is missing or invalid' USING ERRCODE = 'PT422';
  END IF;

  DELETE FROM public.cart_items WHERE id = ANY (claimed_cart_ids) AND user_id = customer_id;
  RETURN result;
END;
$$;

CREATE FUNCTION public.cancel_order(order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  customer_id uuid := auth.uid();
BEGIN
  IF customer_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || customer_id::text, 0));

  UPDATE public.orders AS orders
  SET status = 'cancelled', cancelled_at = now()
  WHERE orders.id = order_id
    AND orders.user_id = customer_id
    AND orders.status = 'completed';

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_from_cart() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_order(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_from_cart() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid) TO authenticated;

COMMIT;
