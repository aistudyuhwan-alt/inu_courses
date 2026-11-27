'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultOrderFilters, orderHistoryHref, type OrderFilters } from '@/app/orders/order-filters'
import { useAuth } from '@/contexts/AuthContext'
import { loadOrderOverview, loadOrders, orderPageSize, type HistoryOrder, type OrderOverview } from '@/lib/order-history'
import { createClient } from '@/lib/supabase/client'

type OrderContextValue = OrderOverview & {
  orders: HistoryOrder[]
  loading: boolean
  overviewLoading: boolean
  overviewError: boolean
  orderPageLoading: boolean
  orderPageError: boolean
  orderPageKey: string | undefined
  pageCount: number
  isOrdered: (courseId: number) => boolean
  selectOrderPage: (filters: OrderFilters) => void
  refreshOrders: () => void
  cancelOrder: (orderId: string) => Promise<boolean>
}

type AccountOrders = {
  ownerId: string | undefined
  overview?: { revision: number; data: OrderOverview | null }
  page?: { revision: number; key: string; orders: HistoryOrder[]; pageCount: number; failed: boolean }
}

const OrderContext = createContext<OrderContextValue | undefined>(undefined)
const emptyOrders: HistoryOrder[] = []
const firstPage = { key: orderHistoryHref(defaultOrderFilters), filters: defaultOrderFilters }
const emptyOverview: OrderOverview = {
  orderCount: 0,
  completedOrderCount: 0,
  cancelledOrderCount: 0,
  enrolledCourseIds: [],
  totalOrderedCourses: 0,
  totalOrderedCredits: 0,
  totalOrderedPrice: 0,
}

export function OrderProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const ownerId = user?.id
  const supabase = createClient()
  const [account, setAccount] = useState<AccountOrders>({ ownerId })
  const [revision, setRevision] = useState(0)
  const [pageRequest, setPageRequest] = useState(firstPage)

  if (account.ownerId !== ownerId) {
    setAccount({ ownerId })
    setPageRequest(firstPage)
    setRevision(0)
  }

  const refreshOrders = useCallback(() => setRevision((current) => current + 1), [])
  const selectOrderPage = useCallback((filters: OrderFilters) => {
    const key = orderHistoryHref(filters)
    setPageRequest((current) => current?.key === key ? current : { key, filters })
  }, [])

  useEffect(() => {
    if (!ownerId) return
    const controller = new AbortController()

    function storeOverview(data: OrderOverview | null) {
      if (controller.signal.aborted) return
      setAccount((current) => current.ownerId === ownerId
        ? { ...current, overview: { revision, data } }
        : current)
    }

    loadOrderOverview(supabase, ownerId, controller.signal).then(storeOverview, (error) => {
      if (controller.signal.aborted) return
      console.error('Order overview lookup failed:', error)
      storeOverview(null)
    })
    return () => controller.abort()
  }, [ownerId, revision, supabase])

  useEffect(() => {
    if (!ownerId) return
    const { key, filters } = pageRequest
    const controller = new AbortController()

    function storePage(orders: HistoryOrder[], count: number, failed: boolean) {
      if (controller.signal.aborted) return
      setAccount((current) => current.ownerId === ownerId
        ? { ...current, page: { revision, key, orders, pageCount: Math.max(1, Math.ceil(count / orderPageSize)), failed } }
        : current)
    }

    loadOrders(supabase, ownerId, filters, controller.signal).then((result) => {
      storePage(result.data ?? [], result.count ?? 0, Boolean(result.error) && result.status !== 416)
    }, (error) => {
      if (controller.signal.aborted) return
      console.error('Order page lookup failed:', error)
      storePage([], 0, true)
    })
    return () => controller.abort()
  }, [ownerId, pageRequest, revision, supabase])

  const cancelOrder = useCallback(async (orderId: string) => {
    if (!ownerId) throw new Error('로그인 후 이용 가능합니다.')
    const { data, error } = await supabase.rpc('cancel_order', { order_id: orderId })
    if (error?.code === 'PGRST202') throw new Error('수강 신청 취소 기능이 서버에 아직 준비되지 않았습니다.')
    if (error?.code === 'PT409') throw new Error('결제한 주문의 취소와 환불은 기초교육원으로 문의해 주세요.')
    if (error) {
      console.error('Order cancellation failed:', error)
      throw new Error('수강 신청을 취소하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    }
    refreshOrders()
    return data === true
  }, [ownerId, refreshOrders, supabase])

  const ownedOverview = ownerId && account.ownerId === ownerId ? account.overview : undefined
  const ownedPage = ownerId && account.ownerId === ownerId ? account.page : undefined
  const overview = ownedOverview?.data ?? emptyOverview
  const enrolledIds = useMemo(() => new Set(overview.enrolledCourseIds), [overview.enrolledCourseIds])
  const isOrdered = useCallback((courseId: number) => enrolledIds.has(courseId), [enrolledIds])
  const overviewLoading = Boolean(ownerId && ownedOverview?.revision !== revision)
  const orderPageLoading = Boolean(ownerId && (ownedPage?.key !== pageRequest.key || ownedPage.revision !== revision))
  const page = ownedPage?.key === pageRequest.key ? ownedPage : undefined

  return (
    <OrderContext.Provider value={{
      ...overview,
      orders: page?.orders ?? emptyOrders,
      loading: overviewLoading || orderPageLoading,
      overviewLoading,
      overviewError: ownedOverview?.data === null,
      orderPageLoading,
      orderPageError: Boolean(page?.failed),
      orderPageKey: page?.key,
      pageCount: page?.pageCount ?? 1,
      isOrdered,
      selectOrderPage,
      refreshOrders,
      cancelOrder,
    }}>
      {children}
    </OrderContext.Provider>
  )
}

export function useOrder() {
  const context = useContext(OrderContext)
  if (!context) throw new Error('useOrder must be used within an OrderProvider')
  return context
}
