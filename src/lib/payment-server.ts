import 'server-only'

import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function paymentSession() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const secret = process.env.TOSS_SECRET_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret || !serviceKey) throw new Error('Payment server configuration is incomplete')

  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return { userId: user.id, admin, authorization: `Basic ${Buffer.from(`${secret}:`).toString('base64')}` }
}

export function parsePaymentOrder(input: unknown) {
  if (!input || typeof input !== 'object' || !('orderId' in input) || !('amount' in input)) return null
  const { orderId, amount } = input
  if (typeof orderId !== 'string' || !/^INU-\d{13}$/.test(orderId) ||
      typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return null
  return { orderId, amount }
}
