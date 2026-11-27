import { parsePaymentOrder, paymentSession } from '@/lib/payment-server'

const tossPayments = 'https://api.tosspayments.com/v1/payments'
const rejectedPayments = new Set(['NOT_FOUND_PAYMENT_SESSION', 'REJECT_CARD_COMPANY', 'REJECT_CARD_PAYMENT'])

function failure(error: string, message: string) {
  return Response.json({ error, message }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return failure('invalid_content_type', '요청 본문을 JSON으로 보내 주세요.')
  }
  const input = await request.json().catch(() => null)
  const order = parsePaymentOrder(input)
  const paymentKey = input?.paymentKey
  if (!order || typeof paymentKey !== 'string' || !paymentKey.trim() || paymentKey.length > 200) {
    return failure('invalid_payment', '결제 키, 주문번호와 금액을 확인해 주세요.')
  }

  try {
    const session = await paymentSession()
    if (!session) return failure('authentication_required', '로그인 후 결제를 확인해 주세요.')

    const args = { p_user_id: session.userId, p_order_id: order.orderId, p_payment_key: paymentKey }
    const { data: intent, error } = await session.admin.rpc('claim_toss_order', { ...args, p_amount: order.amount })
    if (error || !intent) return failure('payment_not_available', '결제에 해당하는 주문과 금액을 확인할 수 없습니다.')

    let approval: Response | undefined
    if (!intent.enrolled_order_id) {
      approval = await fetch(`${tossPayments}/confirm`, {
        method: 'POST',
        headers: {
          Authorization: session.authorization,
          'Content-Type': 'application/json',
          'Idempotency-Key': intent.idempotency_key,
        },
        body: JSON.stringify({ paymentKey, orderId: order.orderId, amount: Number(intent.amount) }),
        signal: AbortSignal.timeout(15_000),
      })
    }

    // Read the original payment on a retry without approving an already settled order again.
    const approvalResult = await approval?.json().catch(() => null)
    const lookup = approval?.ok ? null : await fetch(`${tossPayments}/${encodeURIComponent(paymentKey)}`, {
        headers: { Authorization: session.authorization },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
    })
    const payment = lookup ? await lookup.json().catch(() => null) : approvalResult
    const verified = lookup?.ok ?? approval?.ok
    const matches = payment?.orderId === order.orderId && payment.paymentKey === paymentKey &&
        payment.totalAmount === Number(intent.amount) && payment.currency === 'KRW'
    if (!verified || !matches || payment.status !== 'DONE') {
      const terminal = verified && matches && ['ABORTED', 'EXPIRED', 'CANCELED'].includes(payment.status)
      const rejected = lookup?.status === 404 && rejectedPayments.has(approvalResult?.code)
      if (!intent.enrolled_order_id && (terminal || rejected)) {
        await session.admin.from('toss_payment_orders').update({ payment_key: null })
          .eq('order_id', order.orderId).eq('user_id', session.userId).eq('payment_key', paymentKey)
          .is('enrolled_order_id', null)
      }
      return failure('payment_not_confirmed', '토스페이먼츠에서 결제 승인을 확인하지 못했습니다.')
    }

    const { data: result, error: settlementError } = await session.admin.rpc('settle_toss_order', args)
    if (settlementError || !result) {
      return failure('enrollment_not_settled', '결제 승인 후 수강 신청을 저장하지 못했습니다.')
    }
    return Response.json(payment, { status: 200, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return failure('confirmation_unavailable', '결제 승인 처리 중 문제가 발생했습니다.')
  }
}
