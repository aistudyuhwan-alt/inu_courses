const dayMs = 86_400_000
const koreaOffset = 9 * 3_600_000
const categories = ['학문의 기초', '핵심교양', '심화교양', '미분류'] as const

export type SalesOrder = {
  id: string
  user_id: string
  order_number: string | null
  ordered_at: string
  status: string
  total_courses: number | null
  total_credits: number
  total_price: string
  cancelled_at: string | null
  toss_order_id: string | null
}

export type SalesItem = {
  id: string
  order_id: string
  course_id: number | null
  course_name: string
  professor: string | null
  course_division: string | null
  course_area: string | null
  course_schedule: string | null
  unit_price: string | null
  credits: number
  price: string
  course?: { division: string | null } | null
}

export function kstInputBoundary(value: string, nextDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const utc = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== value) return null
  return new Date(utc.getTime() - koreaOffset + (nextDay ? dayMs : 0)).toISOString()
}

function categoryOf(item: SalesItem) {
  const division = (item.course_division?.trim() || item.course?.division?.trim() || '').replaceAll(/\s/g, '')
  if (division === '학문의기초' || division === '기초교양') return categories[0]
  if (division === '핵심교양' || division === '심화교양') return division
  return categories[3]
}

export function summarizeSales(orders: SalesOrder[], items: SalesItem[], now: number) {
  const koreaNow = new Date(now + koreaOffset)
  const year = koreaNow.getUTCFullYear()
  const month = koreaNow.getUTCMonth()
  const day = koreaNow.getUTCDate()
  const today = Date.UTC(year, month, day) - koreaOffset
  const week = today - (koreaNow.getUTCDay() + 6) % 7 * dayMs
  const monthStart = Date.UTC(year, month, 1) - koreaOffset
  const months = new Map(Array.from({ length: 6 }, (_, index) => [
    new Date(Date.UTC(year, month - 5 + index, 1)).toISOString().slice(0, 7), BigInt(0),
  ]))
  let daily = BigInt(0), weekly = BigInt(0), monthly = BigInt(0), total = BigInt(0)
  const completed = new Map<string, number>()

  for (const order of orders) {
    const timestamp = Date.parse(order.ordered_at)
    if (order.status !== 'completed' || timestamp > now) continue
    completed.set(order.id, timestamp)
    const amount = BigInt(order.total_price)
    total += amount
    if (timestamp >= today) daily += amount
    if (timestamp >= week) weekly += amount
    if (timestamp >= monthStart) monthly += amount
    const key = new Date(timestamp + koreaOffset).toISOString().slice(0, 7)
    if (months.has(key)) months.set(key, months.get(key)! + amount)
  }

  const divisions = Object.fromEntries(categories.map((label) => [label, { count: 0, revenue: BigInt(0) }]))
  const courses = new Map<string, { key: string; name: string; professor: string | null; count: number; revenue: bigint; timestamp: number }>()
  for (const item of items) {
    const timestamp = completed.get(item.order_id)
    if (timestamp === undefined) continue
    const price = BigInt(item.price)
    const division = divisions[categoryOf(item)]
    division.count += 1
    division.revenue += price

    const key = item.course_id == null ? JSON.stringify([item.course_name, item.professor]) : String(item.course_id)
    const course = courses.get(key) ?? { key, name: item.course_name, professor: item.professor, count: 0, revenue: BigInt(0), timestamp }
    course.count += 1
    course.revenue += price
    if (timestamp > course.timestamp) {
      course.name = item.course_name
      course.professor = item.professor
      course.timestamp = timestamp
    }
    courses.set(key, course)
  }

  return {
    totals: { today: String(daily), week: String(weekly), month: String(monthly), all: String(total) },
    months: Array.from(months, ([month, amount]) => ({ month, amount: String(amount) })),
    divisions: categories.filter((label) => label !== '미분류' || divisions[label].count > 0)
      .map((label) => ({ label, count: divisions[label].count, revenue: String(divisions[label].revenue) })),
    popular: [...courses.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko') || a.key.localeCompare(b.key)).slice(0, 10)
      .map(({ key, name, professor, count, revenue }) => ({ key, name, professor, count, revenue: String(revenue) })),
  }
}

export type SalesSummary = ReturnType<typeof summarizeSales>

export function settlementCsv(orders: SalesOrder[], items: SalesItem[]) {
  const header = [
    '주문 ID', '주문번호', '회원 ID', '신청일시(KST)', '주문 상태', '취소일시(KST)', '토스 주문 ID',
    '총 교과목 수', '총 학점', '주문 합계(원)', '주문 항목 ID', '교과목 순번', '교과목명', '담당교수',
    '이수구분', '이수영역', '시간표', '학점', '학점당 단가(원)', '수강가격(원)',
  ]
  const byOrder = new Map<string, SalesItem[]>()
  for (const item of items) {
    const group = byOrder.get(item.order_id)
    if (group) group.push(item)
    else byOrder.set(item.order_id, [item])
  }
  const rows: (string | number | null)[][] = [header]
  const localTime = (value: string | null) => value ? new Date(Date.parse(value) + koreaOffset).toISOString().replace('Z', '+09:00') : ''
  for (const order of [...orders].sort((a, b) => Date.parse(b.ordered_at) - Date.parse(a.ordered_at) || a.id.localeCompare(b.id))) {
    const entries = byOrder.get(order.id) ?? []
    for (const [index, item] of (entries.length ? entries : [null]).entries()) {
      rows.push([
        order.id, order.order_number ?? order.id, order.user_id, localTime(order.ordered_at), order.status,
        localTime(order.cancelled_at), order.toss_order_id, index === 0 ? order.total_courses : null,
        index === 0 ? order.total_credits : null, index === 0 ? order.total_price : null,
        item?.id ?? null, item?.course_id ?? null, item?.course_name ?? null, item?.professor ?? null,
        item?.course_division ?? null, item?.course_area ?? null, item?.course_schedule ?? null,
        item?.credits ?? null, item?.unit_price ?? null, item?.price ?? null,
      ])
    }
  }

  return '\ufeff' + rows.map((row) => row.map((value) => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}
