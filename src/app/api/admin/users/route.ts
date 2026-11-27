import { hasAdminSession } from '@/lib/admin-session'
import { createAdminSupabaseClient } from '@/lib/admin-supabase'

const pageSize = 20
const batchSize = 200
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
type Client = ReturnType<typeof createAdminSupabaseClient>

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function userOrders(client: Client, userId: string) {
  const orders = []
  let offset = 0

  while (true) {
    const { data, error, status } = await client.from('orders')
      .select('id,order_number,ordered_at,total_price::text,status,order_items(id,course_name)')
      .eq('user_id', userId)
      .order('ordered_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + batchSize - 1)
    if (status === 416 && offset > 0) return orders
    if (error) throw error
    orders.push(...data)
    if (data.length < batchSize) return orders
    offset += data.length
  }
}

async function orderStats(client: Client, ids: string[]) {
  const stats = new Map<string, { count: number; paid: bigint }>()
  if (!ids.length) return stats
  let lastId: string | undefined

  while (true) {
    const query = client.from('orders').select('id,user_id,status,total_price::text')
      .in('user_id', ids).order('id').limit(batchSize)
    if (lastId) query.gt('id', lastId)
    const { data, error } = await query
    if (error) throw error
    if (!data.length) return stats
    for (const order of data) {
      const current = stats.get(order.user_id) ?? { count: 0, paid: BigInt(0) }
      current.count += 1
      if (order.status === 'completed') current.paid += BigInt(order.total_price)
      stats.set(order.user_id, current)
    }
    lastId = data[data.length - 1].id
  }
}

export async function GET(request: Request) {
  if (!(await hasAdminSession())) return json({ message: '관리자 인증이 필요합니다.' }, 401)

  try {
    const params = new URL(request.url).searchParams
    const client = createAdminSupabaseClient()
    const userId = params.get('userId')
    if (userId !== null) {
      if (!uuidPattern.test(userId)) return json({ message: '회원 식별자를 확인해 주세요.' }, 400)
      return json({ orders: await userOrders(client, userId) })
    }

    const parsedPage = Number(params.get('page'))
    const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 100_000) : 1
    const start = (page - 1) * pageSize
    const query = client.from('users').select('id,display_name:full_name,email,created_at', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, start + pageSize - 1)
    const keyword = params.get('q')?.trim().slice(0, 100)
    if (keyword) {
      const literal = JSON.stringify(keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      query.or(`full_name.imatch.${literal},email.imatch.${literal}`)
    }
    const { data, count, error, status } = await query
    if (status === 416 && page > 1) return json({ members: [], total: count ?? 0 })
    if (error || count == null) throw error ?? new Error('Missing member count')

    const stats = await orderStats(client, data.map((member) => member.id))
    return json({
      total: count,
      members: data.map((member) => ({
        ...member,
        orderCount: stats.get(member.id)?.count ?? 0,
        totalPaid: stats.get(member.id)?.paid.toString() ?? '0',
      })),
    })
  } catch (error) {
    console.error('Admin member lookup failed:', error)
    return json({ message: '회원 정보를 불러오지 못했습니다.' }, 502)
  }
}
