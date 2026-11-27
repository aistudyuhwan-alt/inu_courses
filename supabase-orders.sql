-- 1. orders 테이블 생성
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ordered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  total_credits INT4 NOT NULL DEFAULT 0,
  total_price INT8 NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed'
);

-- 2. order_items 테이블 생성 (courses 테이블의 PK인 '순번' 컬럼을 참조)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  course_id INT8 NOT NULL REFERENCES public.courses("순번") ON DELETE CASCADE,
  course_name TEXT NOT NULL,
  professor TEXT,
  credits INT4 NOT NULL DEFAULT 0,
  price INT8 NOT NULL DEFAULT 0
);

-- 3. PostgREST API 접근 권한 부여 (AGENTS.md 규칙 준수: anon, authenticated에 SELECT, INSERT 권한 부여)
GRANT SELECT, INSERT ON TABLE public.orders TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.order_items TO anon, authenticated;

-- 4. RLS(Row Level Security) 활성화
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 5. orders 테이블 RLS 정책 설정
-- SELECT: 본인 데이터만 조회 가능
DROP POLICY IF EXISTS "Allow users to select their own orders" ON public.orders;
CREATE POLICY "Allow users to select their own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- INSERT: 로그인한 사용자만 본인 user_id로 주문 생성 가능
DROP POLICY IF EXISTS "Allow users to insert their own orders" ON public.orders;
CREATE POLICY "Allow users to insert their own orders"
  ON public.orders
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- 6. order_items 테이블 RLS 정책 설정
-- SELECT: 본인 주문에 속한 항목만 조회 가능
DROP POLICY IF EXISTS "Allow users to select their own order items" ON public.order_items;
CREATE POLICY "Allow users to select their own order items"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE public.orders.id = public.order_items.order_id
        AND public.orders.user_id = (select auth.uid())
    )
  );

-- INSERT: 본인의 주문에 대해서만 주문 항목 추가 가능
DROP POLICY IF EXISTS "Allow users to insert their own order items" ON public.order_items;
CREATE POLICY "Allow users to insert their own order items"
  ON public.order_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE public.orders.id = public.order_items.order_id
        AND public.orders.user_id = (select auth.uid())
    )
  );
