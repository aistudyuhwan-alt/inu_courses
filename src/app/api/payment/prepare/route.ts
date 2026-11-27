import { parsePaymentOrder, paymentSession } from '@/lib/payment-server'

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 })
  const order = parsePaymentOrder(await request.json().catch(() => null))
  if (!order) return Response.json({ message: '올바른 결제 금액을 확인해 주세요.' }, { status: 400 })

  try {
    const session = await paymentSession()
    if (!session) return Response.json({ message: '로그인 후 결제해 주세요.' }, { status: 401 })

    const { data, error } = await session.admin.rpc('prepare_toss_order', {
      p_user_id: session.userId, p_order_id: order.orderId, p_amount: order.amount,
    })
    if (error?.code === 'PT422') {
      return Response.json({ message: '장바구니와 결제 금액을 다시 확인해 주세요.' }, { status: 422 })
    }
    if (error?.code === 'PT409' || error?.code === '23505') {
      return Response.json({ message: '이미 완료된 신청 또는 처리 중인 결제가 있습니다. 주문내역을 확인해 주세요.' }, { status: 409 })
    }
    if (error || Number(data) !== order.amount) return Response.json({ message: '결제를 준비하지 못했습니다.' }, { status: 502 })
    return Response.json(order)
  } catch {
    return Response.json({ message: '결제 서버에 연결하지 못했습니다.' }, { status: 503 })
  }
}
