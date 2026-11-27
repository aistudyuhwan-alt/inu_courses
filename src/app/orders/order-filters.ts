export const orderStatuses = [
  { value: 'all', label: '전체' },
  { value: 'completed', label: '수강 신청 완료' },
  { value: 'cancelled', label: '수강 신청 취소' },
] as const

export const orderPeriods = [
  { value: '0', label: '전체 기간' },
  { value: '1', label: '최근 1개월' },
  { value: '3', label: '최근 3개월' },
  { value: '6', label: '최근 6개월' },
  { value: '12', label: '최근 1년' },
] as const

export const orderSearchFields = [
  { value: 'course_name', label: '교과목명' },
  { value: 'professor', label: '담당교수' },
  { value: 'order_number', label: '주문번호' },
] as const

export type OrderFilters = {
  status: typeof orderStatuses[number]['value']
  period: typeof orderPeriods[number]['value']
  field: typeof orderSearchFields[number]['value']
  q: string
  page: number
}

export const defaultOrderFilters: OrderFilters = {
  status: 'all',
  period: '0',
  field: 'course_name',
  q: '',
  page: 1,
}

export function orderHistoryHref({ status, period, field, q, page }: OrderFilters) {
  const params = new URLSearchParams()
  if (status !== 'all') params.set('status', status)
  if (period !== '0') params.set('period', period)
  if (field !== 'course_name') params.set('field', field)
  if (q) params.set('q', q)
  if (page > 1) params.set('page', String(page))
  return params.size ? `/orders?${params}` : '/orders'
}
