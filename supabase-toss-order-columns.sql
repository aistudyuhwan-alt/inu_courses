BEGIN;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS toss_payment_key text,
  ADD COLUMN IF NOT EXISTS toss_order_id text,
  ALTER COLUMN status SET DEFAULT 'pending',
  DROP CONSTRAINT IF EXISTS orders_status_valid,
  ADD CONSTRAINT orders_status_valid CHECK (status IN ('pending', 'completed', 'cancelled'));

COMMIT;
