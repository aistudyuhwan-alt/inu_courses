import { hasAdminSession } from '@/lib/admin-session'
import { createAdminSupabaseClient } from '@/lib/admin-supabase'
import { kstInputBoundary, settlementCsv, summarizeSales, type SalesItem, type SalesOrder } from '@/app/admin/stats/sales'

const headers = { 'Cache-Control': 'no-store' }
const batchSize = 500
type Range = { start: string; end: string }

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers })
}

async function collect<T extends { id: string }>(fetchPage: (cursor?: string) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const records: T[] = []
  let cursor: string | undefined
  while (true) {
    const { data, error } = await fetchPage(cursor)
    if (error) throw error
    if (!data?.length) return records
    records.push(...data)
    cursor = data[data.length - 1].id
  }
}

async function readSales(range?: Range) {
  const client = createAdminSupabaseClient()
  const [orders, items] = await Promise.all([
    collect<SalesOrder>((cursor) => {
      const query = client.from('orders')
        .select('id,user_id,order_number,ordered_at,status,total_courses,total_credits,total_price::text,cancelled_at,toss_order_id')
        .order('id').limit(batchSize)
      if (cursor) query.gt('id', cursor)
      if (range) query.gte('ordered_at', range.start).lt('ordered_at', range.end)
      else query.eq('status', 'completed')
      return query.overrideTypes<SalesOrder[], { merge: false }>()
    }),
    collect<SalesItem>((cursor) => {
      const query = client.from('order_items').select(
        'id,order_id,course_id,course_name,professor,course_division,course_area,course_schedule,unit_price::text,credits,price::text,orders!inner(),course:courses(division:"이수구분")',
      ).order('id').limit(batchSize)
      if (cursor) query.gt('id', cursor)
      if (range) query.gte('orders.ordered_at', range.start).lt('orders.ordered_at', range.end)
      else query.eq('orders.status', 'completed')
      return query.overrideTypes<SalesItem[], { merge: false }>()
    }),
  ])
  return { orders, items }
}

export async function GET(request: Request) {
  if (!(await hasAdminSession())) return json({ message: '관리자 인증이 필요합니다.' }, 401)

  const params = new URL(request.url).searchParams
  const exporting = params.get('format') === 'csv'
  try {
    if (exporting) {
      const startDate = params.get('start') ?? ''
      const endDate = params.get('end') ?? ''
      const start = kstInputBoundary(startDate)
      const end = kstInputBoundary(endDate, true)
      if (!start || !end || start >= end) return json({ message: '다운로드할 시작일과 종료일을 확인해 주세요.' }, 400)
      const { orders, items } = await readSales({ start, end })
      return new Response(settlementCsv(orders, items), {
        headers: {
          ...headers,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="settlement-${startDate}-${endDate}.csv"`,
        },
      })
    }

    const { orders, items } = await readSales()
    return json(summarizeSales(orders, items, Date.now()))
  } catch (error) {
    console.error('Admin sales lookup failed:', error)
    return json({ message: exporting ? '정산 데이터를 내려받지 못했습니다.' : '매출 현황을 불러오지 못했습니다.' }, 502)
  }
}
