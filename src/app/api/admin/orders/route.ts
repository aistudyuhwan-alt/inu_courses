import { hasAdminSession } from '@/lib/admin-session'
import { createAdminSupabaseClient } from '@/lib/admin-supabase'

const headers = { 'Cache-Control': 'no-store' }
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const batch = 200
const orderFields = 'id,user_id,order_number,ordered_at,total_credits,total_price::text,status'

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers })
}

function kstBoundary(value: string, nextDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const utcDate = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(utcDate.getTime()) || utcDate.toISOString().slice(0, 10) !== value) return null
  return new Date(utcDate.getTime() - 9 * 3600_000 + (nextDay ? 86_400_000 : 0)).toISOString()
}

export async function GET(request: Request) {
  if (!(await hasAdminSession())) return json({ message: '관리자 인증이 필요합니다.' }, 401)

  try {
    const params = new URL(request.url).searchParams
    const client = createAdminSupabaseClient()
    const detail = params.get('orderId')
    if (detail !== null) {
      if (!uuid.test(detail)) return json({ message: '주문번호를 확인해 주세요.' }, 400)
      const items = []
      let lastId: string | undefined
      while (true) {
        const query = client.from('order_items').select('id,course_name,professor,credits,price::text')
          .eq('order_id', detail).order('id').limit(batch)
        if (lastId) query.gt('id', lastId)
        const { data, error } = await query
        if (error) throw error
        if (!data.length) return json({ items })
        items.push(...data)
        lastId = data[data.length - 1].id
      }
    }

    const startDate = params.get('start') || ''
    const endDate = params.get('end') || ''
    const start = startDate ? kstBoundary(startDate) : null
    const end = endDate ? kstBoundary(endDate, true) : null
    if ((startDate && !start) || (endDate && !end) || (start && end && start >= end)) {
      return json({ message: '시작일과 종료일을 확인해 주세요.' }, 400)
    }
    const status = params.get('status')
    const keyword = params.get('q')?.trim().slice(0, 100).toLowerCase() ?? ''
    const orders = []
    const names = new Map<string, string>()
    let offset = 0

    while (true) {
      const query = client.from('orders').select(orderFields)
        .order('ordered_at', { ascending: false }).order('id', { ascending: false })
        .range(offset, offset + batch - 1)
      if (start) query.gte('ordered_at', start)
      if (end) query.lt('ordered_at', end)
      if (status === 'completed' || status === 'cancelled') query.eq('status', status)
      const { data, error, status: queryStatus } = await query
      if (queryStatus === 416 && offset > 0) break
      if (error) throw error
      if (!data.length) break

      const ids = Array.from(new Set(data.map((order) => order.user_id).filter((id) => id && !names.has(id))))
      if (ids.length) {
        const { data: users, error: userError } = await client.from('users').select('id,display_name:full_name').in('id', ids)
        if (userError) throw userError
        for (const id of ids) names.set(id, '')
        for (const user of users) names.set(user.id, user.display_name?.trim() ?? '')
      }

      for (const { user_id, ...order } of data) {
        const displayName = names.get(user_id) || ''
        if (displayName.toLowerCase().includes(keyword)) orders.push({ ...order, display_name: displayName })
      }
      offset += data.length
      if (data.length < batch) break
    }
    return json({ orders })
  } catch (error) {
    console.error('Admin orders lookup failed:', error)
    return json({ message: '수강신청 내역을 불러오지 못했습니다.' }, 502)
  }
}

export async function PATCH(request: Request) {
  if (!(await hasAdminSession())) return json({ message: '관리자 인증이 필요합니다.' }, 401)
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return json({ message: 'JSON 요청이 필요합니다.' }, 415)

  const body = await request.json().catch(() => null)
  const { id, status, previous } = body ?? {}
  if (typeof id !== 'string' || !uuid.test(id) ||
      !((previous === 'completed' && status === 'cancelled') || (previous === 'cancelled' && status === 'completed'))) {
    return json({ message: '변경할 주문과 상태를 확인해 주세요.' }, 400)
  }

  try {
    const { data, error } = await createAdminSupabaseClient().from('orders')
      .update({ status, cancelled_at: status === 'cancelled' ? new Date().toISOString() : null })
      .eq('id', id).eq('status', previous).select('id,status').maybeSingle()
    if (error) throw error
    if (!data) return json({ message: '주문 상태가 바뀌었습니다. 목록을 갱신한 뒤 다시 시도해 주세요.' }, 409)
    return json(data)
  } catch (error) {
    console.error('Admin order status update failed:', error)
    return json({ message: '주문 상태를 변경하지 못했습니다.' }, 502)
  }
}
