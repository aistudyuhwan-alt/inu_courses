-- Apply supabase-toss-order-columns.sql before this migration.
BEGIN;

CREATE TABLE public.toss_payment_orders (
  order_id text PRIMARY KEY CHECK (order_id ~ '^INU-[0-9]{13}$'),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount bigint NOT NULL CHECK (amount > 0),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array'),
  idempotency_key uuid NOT NULL DEFAULT gen_random_uuid(),
  payment_key text UNIQUE,
  enrolled_order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.toss_payment_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.toss_payment_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.toss_payment_orders TO service_role;
GRANT SELECT, INSERT ON public.orders, public.order_items TO service_role;
GRANT SELECT, DELETE ON public.cart_items TO service_role;
GRANT SELECT ON public.courses TO service_role;
CREATE UNIQUE INDEX toss_one_unsettled_payment_per_user ON public.toss_payment_orders (user_id)
  WHERE payment_key IS NOT NULL AND enrolled_order_id IS NULL;

CREATE FUNCTION public.prepare_toss_order(p_user_id uuid, p_order_id text, p_amount bigint)
RETURNS bigint LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  snapshot jsonb;
  expected_amount bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || p_user_id::text, 0));
  IF EXISTS (SELECT 1 FROM public.toss_payment_orders
    WHERE user_id = p_user_id AND payment_key IS NOT NULL AND enrolled_order_id IS NULL)
  THEN RAISE EXCEPTION 'An earlier payment is awaiting settlement' USING ERRCODE = 'PT409'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.cart_items cart
    JOIN public.order_items item ON item.course_id = cart.course_id
    JOIN public.orders enrolled ON enrolled.id = item.order_id
    WHERE cart.user_id = p_user_id AND enrolled.user_id = p_user_id AND enrolled.status = 'completed'
  ) THEN RAISE EXCEPTION 'Cart contains a completed enrollment' USING ERRCODE = 'PT409'; END IF;

  WITH cart_snapshot AS (
    SELECT cart.id AS cart_item_id, cart.course_id,
      coalesce(nullif(course."교과목명", ''), '과목명 미정') AS course_name,
      coalesce(nullif(course."담당교수", ''), '미정') AS professor,
      nullif(btrim(course."이수구분"), '') AS course_division,
      nullif(btrim(course."이수영역"), '') AS course_area,
      coalesce(nullif(btrim(course."시간표(시간)"), ''), nullif(btrim(course."시간표(교시)"), '')) AS course_schedule,
      nullif(btrim(course."단가"::text), '')::numeric AS unit_price,
      nullif(btrim(course."학점"::text), '')::int AS credits,
      nullif(btrim(course."수강가격"::text), '')::bigint AS price
    FROM public.cart_items cart JOIN public.courses course ON course."순번" = cart.course_id
    WHERE cart.user_id = p_user_id
  )
  SELECT jsonb_agg(to_jsonb(cart_snapshot) ORDER BY cart_item_id), sum(price)
  INTO snapshot, expected_amount
  FROM cart_snapshot
  HAVING count(*) > 0 AND bool_and(credits IS NOT NULL AND credits >= 0 AND price IS NOT NULL AND price >= 0);

  IF expected_amount IS NULL OR expected_amount <= 0 OR expected_amount IS DISTINCT FROM p_amount THEN
    RAISE EXCEPTION 'Cart amount changed or is invalid' USING ERRCODE = 'PT422';
  END IF;

  INSERT INTO public.toss_payment_orders (order_id, user_id, amount, items)
  VALUES (p_order_id, p_user_id, expected_amount, snapshot);
  RETURN expected_amount;
END;
$$;

CREATE FUNCTION public.claim_toss_order(p_user_id uuid, p_order_id text, p_payment_key text, p_amount bigint)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  intent public.toss_payment_orders%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || p_user_id::text, 0));
  SELECT * INTO intent FROM public.toss_payment_orders WHERE order_id = p_order_id AND user_id = p_user_id;
  IF NOT FOUND OR intent.amount IS DISTINCT FROM p_amount
    OR (intent.payment_key IS NOT NULL AND intent.payment_key <> p_payment_key)
    OR (intent.payment_key IS NULL AND intent.created_at < now() - interval '30 minutes')
  THEN RAISE EXCEPTION 'Payment does not match an open order' USING ERRCODE = 'PT422'; END IF;

  IF intent.payment_key IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM jsonb_to_recordset(intent.items) AS snapshot(course_id bigint)
      JOIN public.order_items item ON item.course_id = snapshot.course_id
      JOIN public.orders enrolled ON enrolled.id = item.order_id
      WHERE enrolled.user_id = p_user_id AND enrolled.status = 'completed'
    ) THEN RAISE EXCEPTION 'Course already enrolled' USING ERRCODE = 'PT409'; END IF;

    UPDATE public.toss_payment_orders SET payment_key = p_payment_key WHERE order_id = p_order_id;
  END IF;
  RETURN jsonb_build_object('idempotency_key', intent.idempotency_key, 'enrolled_order_id', intent.enrolled_order_id, 'amount', intent.amount);
END;
$$;

CREATE FUNCTION public.settle_toss_order(p_user_id uuid, p_order_id text, p_payment_key text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  intent public.toss_payment_orders%ROWTYPE;
  final_id uuid;
  cart_ids uuid[];
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || p_user_id::text, 0));
  SELECT * INTO intent FROM public.toss_payment_orders
  WHERE order_id = p_order_id AND user_id = p_user_id AND payment_key = p_payment_key;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment has not been claimed' USING ERRCODE = 'PT422'; END IF;

  SELECT array_agg(cart_item_id) INTO cart_ids FROM jsonb_to_recordset(intent.items) AS item(cart_item_id uuid);
  final_id := intent.enrolled_order_id;
  IF final_id IS NULL THEN
    INSERT INTO public.orders (
      user_id, order_number, total_courses, total_credits, total_price,
      toss_payment_key, toss_order_id, status
    )
    SELECT p_user_id, p_order_id, count(*)::int, sum(credits)::int, intent.amount,
      intent.payment_key, intent.order_id, 'completed'
    FROM jsonb_to_recordset(intent.items) AS item(credits int)
    RETURNING id INTO final_id;

    INSERT INTO public.order_items (order_id, course_id, course_name, professor, credits, price, course_division, course_area, course_schedule, unit_price)
    SELECT final_id, course."순번", item.course_name, item.professor, item.credits, item.price,
      item.course_division, item.course_area, item.course_schedule, item.unit_price
    FROM jsonb_to_recordset(intent.items) AS item(
      course_id bigint, course_name text, professor text, credits int, price bigint,
      course_division text, course_area text, course_schedule text, unit_price numeric
    )
    LEFT JOIN public.courses course ON course."순번" = item.course_id;

    DELETE FROM public.cart_items WHERE user_id = p_user_id AND id = ANY (cart_ids);
    UPDATE public.toss_payment_orders SET enrolled_order_id = final_id WHERE order_id = p_order_id;
  END IF;

  RETURN jsonb_build_object('orderId', final_id, 'cartItemIds', cart_ids);
END;
$$;

-- Preserve the old enrollment cancellation behavior for orders created before payment.
CREATE OR REPLACE FUNCTION public.cancel_order(order_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  customer_id uuid := auth.uid();
BEGIN
  IF customer_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('orders:' || customer_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.toss_payment_orders payment
    WHERE payment.user_id = customer_id AND payment.enrolled_order_id = cancel_order.order_id
  ) THEN RAISE EXCEPTION 'Paid orders require refund handling' USING ERRCODE = 'PT409'; END IF;
  UPDATE public.orders AS orders SET status = 'cancelled', cancelled_at = now()
  WHERE orders.id = cancel_order.order_id AND orders.user_id = customer_id AND orders.status = 'completed';
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_toss_order(uuid, text, bigint), public.claim_toss_order(uuid, text, text, bigint),
  public.settle_toss_order(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_toss_order(uuid, text, bigint), public.claim_toss_order(uuid, text, text, bigint),
  public.settle_toss_order(uuid, text, text) TO service_role;

-- Prevent old clients from creating a completed order without an approved payment.
REVOKE EXECUTE ON FUNCTION public.create_order_from_cart() FROM PUBLIC, anon, authenticated;
COMMIT;
