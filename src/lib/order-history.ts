import type { createClient } from '@/lib/supabase/client'
import type { Order, OrderItem } from '@/types/course'
import type { OrderFilters } from '@/app/orders/order-filters'

type Client = ReturnType<typeof createClient>
export const orderPageSize = 5
const orderFields = 'id, ordered_at, status, total_credits, total_price'
const itemFields = 'id, course_name, professor, credits, price'

export type HistoryOrder = Pick<Order, 'id' | 'ordered_at' | 'status' | 'total_credits' | 'total_price'> & {
  order_number?: string | null
  total_courses?: number | null
  cancelled_at?: string | null
  order_items: (Pick<OrderItem, 'id' | 'course_name' | 'credits' | 'price'> & {
    professor: string | null
    course_division?: string | null
    course_area?: string | null
    course_schedule?: string | null
    unit_price?: number | null
  })[] | null
}

export type OrderOverview = {
  orderCount: number
  completedOrderCount: number
  cancelledOrderCount: number
  enrolledCourseIds: number[]
  totalOrderedCourses: number
  totalOrderedCredits: number
  totalOrderedPrice: number
}

const summaryBatchSize = 500

async function collectRows<T>(fetchPage: (start: number, end: number) => PromiseLike<{
  data: T[] | null
  count: number | null
  error: unknown
}>) {
  const rows: T[] = []
  while (true) {
    const { data, count, error } = await fetchPage(rows.length, rows.length + summaryBatchSize - 1)
    if (error) throw error
    if (!data?.length) return rows
    rows.push(...data)
    if (count == null ? data.length < summaryBatchSize : rows.length >= count) return rows
  }
}

export async function loadOrderOverview(supabase: Client, ownerId: string, signal: AbortSignal): Promise<OrderOverview> {
  const { data, error } = await supabase.rpc('order_history_summary').abortSignal(signal)
  if (error && error.code !== 'PGRST202') throw error
  if (data && Array.isArray(data.enrolled_course_ids)) {
    return {
      orderCount: Number(data.orders),
      completedOrderCount: Number(data.completed_orders),
      cancelledOrderCount: Number(data.cancelled_orders),
      enrolledCourseIds: data.enrolled_course_ids.map(Number),
      totalOrderedCourses: Number(data.courses),
      totalOrderedCredits: Number(data.credits),
      totalOrderedPrice: Number(data.price),
    }
  }

  // Legacy schemas use only the columns needed by the overview, independently of the order list.
  const [all, cancelled, completed, items] = await Promise.all([
    supabase.from('orders').select('id', { count: 'exact', head: true })
      .eq('user_id', ownerId).abortSignal(signal),
    supabase.from('orders').select('id', { count: 'exact', head: true })
      .eq('user_id', ownerId).eq('status', 'cancelled').abortSignal(signal),
    collectRows((start, end) => supabase.from('orders').select('total_credits, total_price', { count: 'exact' })
      .eq('user_id', ownerId).eq('status', 'completed').order('id').range(start, end).abortSignal(signal)),
    collectRows((start, end) => supabase.from('order_items').select('course_id, orders!inner()', { count: 'exact' })
      .eq('orders.user_id', ownerId).eq('orders.status', 'completed').order('id').range(start, end).abortSignal(signal)),
  ])
  if (all.error) throw all.error
  if (cancelled.error) throw cancelled.error

  return {
    orderCount: all.count ?? 0,
    completedOrderCount: completed.length,
    cancelledOrderCount: cancelled.count ?? 0,
    enrolledCourseIds: Array.from(new Set(items.flatMap(({ course_id }) => course_id == null ? [] : [Number(course_id)]))),
    totalOrderedCourses: items.length,
    totalOrderedCredits: completed.reduce((sum, order) => sum + Number(order.total_credits), 0),
    totalOrderedPrice: completed.reduce((sum, order) => sum + Number(order.total_price), 0),
  }
}

function koreaPeriodStart(months: number) {
  const offset = 9 * 60 * 60 * 1000
  const koreaDate = new Date(Date.now() + offset)
  const month = koreaDate.getUTCMonth() - months
  const year = koreaDate.getUTCFullYear()
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const day = Math.min(koreaDate.getUTCDate(), lastDay)
  return new Date(Date.UTC(year, month, day) - offset).toISOString()
}

export async function loadOrders(supabase: Client, ownerId: string, filters: OrderFilters, signal: AbortSignal, legacy = false): Promise<{
  data: HistoryOrder[] | null
  count: number | null
  error: { code: string } | null
  status: number
}> {
  const itemSearch = filters.q && filters.field !== 'order_number'
  const searchEmbed = itemSearch ? ', matches:order_items!inner()' : ''
  const selection = legacy
    ? `${orderFields}, order_items(${itemFields})${searchEmbed}`
    : `order_number, total_courses, cancelled_at, ${orderFields}, order_items(${itemFields}, course_division, course_area, course_schedule, unit_price)${searchEmbed}`
  const start = (filters.page - 1) * orderPageSize
  const query = supabase.from('orders')
    .select(selection, { count: 'exact' })
    .eq('user_id', ownerId)
    .order('ordered_at', { ascending: false })
    .order('id', { ascending: false })
    .range(start, start + orderPageSize - 1)
    .abortSignal(signal)

  if (filters.status !== 'all') query.eq('status', filters.status)
  if (filters.period !== '0') query.gte('ordered_at', koreaPeriodStart(Number(filters.period)))

  // Pass only literal search text to PostgreSQL's case-insensitive regex operator.
  const pattern = filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (itemSearch) query.filter(`matches.${filters.field}`, 'imatch', pattern)
  else if (filters.q && !legacy) query.filter('order_number', 'imatch', pattern)
  else if (filters.q) {
    // Pre-migration orders display the first eight hexadecimal characters of their UUID.
    if (!/^[a-f\d]{1,8}$/i.test(filters.q)) return { data: [], count: 0, error: null, status: 200 }
    query.gte('id', `${filters.q.toLowerCase().padEnd(8, '0')}-0000-0000-0000-000000000000`)
      .lte('id', `${filters.q.toLowerCase().padEnd(8, 'f')}-ffff-ffff-ffff-ffffffffffff`)
  }

  const result = await query.overrideTypes<HistoryOrder[], { merge: false }>()
  return result.error?.code === '42703' && !legacy
    ? await loadOrders(supabase, ownerId, filters, signal, true)
    : result
}
