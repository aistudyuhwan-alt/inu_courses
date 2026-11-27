import { createAdminSupabaseClient } from '@/lib/admin-supabase'
import { hasAdminSession } from '@/lib/admin-session'

const headers = { 'Cache-Control': 'no-store' }
const koreaOffset = 9 * 60 * 60 * 1000

function koreaBoundaries(now: number) {
  const koreaDate = new Date(now + koreaOffset)
  const year = koreaDate.getUTCFullYear()
  const month = koreaDate.getUTCMonth()
  const day = koreaDate.getUTCDate()
  const boundary = (months: number, days: number) => new Date(Date.UTC(year, months, days) - koreaOffset).toISOString()

  return {
    today: boundary(month, day),
    tomorrow: boundary(month, day + 1),
    monthStart: boundary(month, 1),
    nextMonth: boundary(month + 1, 1),
  }
}

async function monthlyRevenue(client: ReturnType<typeof createAdminSupabaseClient>, start: string, end: string) {
  let total = BigInt(0)
  let lastId: string | undefined

  while (true) {
    const query = client.from('orders').select('id, total_price::text')
      .gte('ordered_at', start).lt('ordered_at', end).order('id').limit(500)
    if (lastId) query.gt('id', lastId)
    const { data, error } = await query.overrideTypes<{ id: string; total_price: string | null }[], { merge: false }>()
    if (error) throw error
    if (!data.length) return total.toString()

    for (const order of data) {
      if (order.total_price !== null) total += BigInt(order.total_price)
    }
    lastId = data[data.length - 1].id
  }
}

export async function GET() {
  if (!(await hasAdminSession())) return Response.json({ message: '관리자 인증이 필요합니다.' }, { status: 401, headers })

  try {
    const client = createAdminSupabaseClient()
    const period = koreaBoundaries(Date.now())
    const [courses, members, orders, revenue] = await Promise.all([
      client.from('courses').select('*', { count: 'exact', head: true }),
      client.from('users').select('id', { count: 'exact', head: true }),
      client.from('orders').select('id', { count: 'exact', head: true }).gte('ordered_at', period.today).lt('ordered_at', period.tomorrow),
      monthlyRevenue(client, period.monthStart, period.nextMonth),
    ])

    if (courses.count == null || members.count == null || orders.count == null) {
      throw courses.error ?? members.error ?? orders.error ?? new Error('Missing dashboard counts')
    }
    return Response.json({ courses: courses.count, members: members.count, orders: orders.count, revenue }, { headers })
  } catch (error) {
    console.error('Admin dashboard metrics lookup failed:', error)
    return Response.json({ message: '현황을 불러오지 못했습니다.' }, { status: 502, headers })
  }
}
