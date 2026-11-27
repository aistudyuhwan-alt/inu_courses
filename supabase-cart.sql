-- 1. courses 테이블의 기본키(Primary Key) 확인 및 '순번' 컬럼에 PK 설정 (기본키가 없을 경우 대비)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.courses'::regclass AND contype = 'p'
  ) THEN
    ALTER TABLE public.courses ADD PRIMARY KEY ("순번");
  END IF;
END $$;

-- 2. cart_items 테이블 생성
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id INT8 NOT NULL REFERENCES public.courses("순번") ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cart_items_user_course_unique UNIQUE (user_id, course_id)
);

-- 3. PostgREST API 접근 권한 부여 (AGENTS.md 규칙 준수)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cart_items TO anon, authenticated;

-- 4. RLS(Row Level Security) 활성화
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

-- 5. RLS 정책 설정
-- SELECT: 본인 데이터만 조회 가능
DROP POLICY IF EXISTS "Allow users to select their own cart items" ON public.cart_items;
CREATE POLICY "Allow users to select their own cart items"
  ON public.cart_items
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- INSERT: 로그인한 사용자만 본인 user_id로 삽입 가능
DROP POLICY IF EXISTS "Allow users to insert their own cart items" ON public.cart_items;
CREATE POLICY "Allow users to insert their own cart items"
  ON public.cart_items
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- DELETE: 본인 데이터만 삭제 가능
DROP POLICY IF EXISTS "Allow users to delete their own cart items" ON public.cart_items;
CREATE POLICY "Allow users to delete their own cart items"
  ON public.cart_items
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);
