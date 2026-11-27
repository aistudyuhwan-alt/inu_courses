'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import Form from 'next/form'
import { useRouter } from 'next/navigation'
import { ArrowLeft, BookOpen, CalendarDays, FileText, GraduationCap, Inbox, Search, Wallet, X } from 'lucide-react'
import { CourseHeaderActions } from '@/components/CourseHeaderActions'
import { CreditBadge } from '@/components/CreditBadge'
import { useAuth } from '@/contexts/AuthContext'
import { useOrder } from '@/contexts/OrderContext'
import type { HistoryOrder } from '@/lib/order-history'
import { toast } from 'sonner'
import { OrderHistorySkeleton } from './OrderHistorySkeleton'
import { orderHistoryHref, orderPeriods, orderSearchFields, orderStatuses, type OrderFilters } from './order-filters'

const number = new Intl.NumberFormat('ko-KR')
const timeZone = 'Asia/Seoul'
const dayKey = new Intl.DateTimeFormat('sv-SE', { timeZone })
const orderDay = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone })
const orderDateTime = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
})
const buttonClass = 'inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-600 disabled:cursor-not-allowed disabled:opacity-50'
const actionClass = `${buttonClass} border border-zinc-200 bg-white text-zinc-700 enabled:hover:border-zinc-300 enabled:hover:bg-zinc-100`
const primaryClass = `${buttonClass} bg-zinc-900 text-white hover:bg-black disabled:hover:bg-zinc-900`
const browseClass = `mt-5 ${primaryClass}`
const dialogClass = 'm-auto w-[calc(100%_-_1.5rem)] max-h-none overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm sm:w-[calc(100%_-_3rem)] sm:rounded-3xl'
const dialogContentClass = 'flex max-h-[calc(100dvh_-_1.5rem)] min-w-0 flex-col sm:max-h-[min(88dvh,48rem)] [@media(max-height:420px)]:block [@media(max-height:420px)]:overflow-y-auto'

function courseCount(order: HistoryOrder) {
  return order.total_courses ?? order.order_items?.length ?? 0
}

function orderNumber(order: HistoryOrder) {
  return order.order_number ?? order.id.slice(0, 8).toUpperCase()
}

export function OrderHistory({ filters }: { filters: OrderFilters }) {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const {
    orders, orderCount, totalOrderedCourses, totalOrderedCredits, totalOrderedPrice,
    overviewLoading, overviewError, orderPageLoading, orderPageError, orderPageKey,
    pageCount, selectOrderPage, refreshOrders,
  } = useOrder()
  const awaitingPage = orderPageLoading || orderPageKey !== orderHistoryHref(filters)
  const overviewUnavailable = overviewLoading || overviewError

  useEffect(() => {
    if (user) selectOrderPage(filters)
    else if (!isLoading) router.replace('/')
  }, [filters, isLoading, router, selectOrderPage, user])

  useEffect(() => {
    if (!awaitingPage && !orderPageError && filters.page > pageCount) {
      router.replace(orderHistoryHref({ ...filters, page: pageCount }))
    }
  }, [awaitingPage, filters, orderPageError, pageCount, router])

  if (isLoading) return <OrderHistorySkeleton fullPage />
  if (!user) return null

  const metrics = [
    { label: '전체 수강 신청 건수', value: orderCount, unit: '건', Icon: FileText },
    { label: '수강 신청 완료 교과목 수', value: totalOrderedCourses, unit: '개', Icon: BookOpen },
    { label: '총 신청 학점', value: totalOrderedCredits, unit: '학점', Icon: GraduationCap },
    { label: '총 수강 신청 금액', value: totalOrderedPrice, unit: '원', Icon: Wallet },
  ]

  const groups = new Map<string, HistoryOrder[]>()
  for (const order of orders) {
    const day = dayKey.format(new Date(order.ordered_at))
    const group = groups.get(day)
    if (group) group.push(order)
    else groups.set(day, [order])
  }

  const filtered = filters.status !== 'all' || filters.period !== '0' || Boolean(filters.q)

  return (
    <main className="min-h-screen bg-zinc-100 px-3 pb-12 pt-4 text-zinc-900 sm:px-6 sm:pb-16 sm:pt-6">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-3 py-3 shadow-sm sm:px-5">
          <Link href="/" className={`${actionClass} gap-1.5 whitespace-nowrap border-transparent`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            메인으로
          </Link>
          <CourseHeaderActions showOrders={false} />
        </header>

        <div className="mb-6 px-1 sm:mb-7">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">주문내역</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">신청한 교과목과 수강 신청 내역을 확인할 수 있습니다</p>
        </div>

        <dl aria-label="수강 신청 요약" className="mb-5 grid grid-cols-2 gap-2.5 max-[339px]:grid-cols-1 sm:gap-4 lg:grid-cols-4">
          {metrics.map(({ label, value, unit, Icon }) => (
            <div key={label} className="flex min-w-0 flex-col rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm sm:p-5">
              <Icon aria-hidden="true" className="mb-3 size-9 rounded-xl border border-zinc-200/80 bg-zinc-50 p-2 text-zinc-700" />
              <dt className="mb-2 text-xs font-medium leading-relaxed text-zinc-600">{label}</dt>
              <dd className="mt-auto min-w-0 break-words text-xl font-bold tabular-nums leading-tight tracking-tight sm:text-3xl">
                {overviewUnavailable ? '—' : <>{number.format(value)}<span className="ml-1 text-xs font-semibold text-zinc-500 sm:text-sm">{unit}</span></>}
              </dd>
            </div>
          ))}
        </dl>
        {overviewError && (
          <div className="mb-5 flex items-center gap-3 px-1 text-sm text-zinc-700">
            <p role="alert">수강 신청 요약을 불러오지 못했습니다.</p>
            <button type="button" onClick={refreshOrders} className={actionClass}>다시 시도</button>
          </div>
        )}

        <section aria-label="주문내역 필터" className="mb-7 space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm sm:p-4">
          <nav aria-label="신청 상태" className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 sm:w-fit">
            {orderStatuses.map(({ value, label }) => (
              <Link
                key={value}
                href={orderHistoryHref({ ...filters, status: value, page: 1 })}
                prefetch={false}
                aria-current={filters.status === value ? 'true' : undefined}
                className={`${buttonClass} min-w-0 px-2 leading-tight text-zinc-600 hover:bg-zinc-200/60 aria-[current=true]:bg-white aria-[current=true]:text-zinc-900 aria-[current=true]:shadow-sm`}
              >
                {label}
              </Link>
            ))}
          </nav>
          <Form key={orderHistoryHref({ ...filters, page: 1 })} action="/orders" className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:grid-cols-[minmax(0,11rem)_minmax(0,8rem)_minmax(0,1fr)_auto_auto]">
            <input type="hidden" name="status" value={filters.status} />
            <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-600 transition-colors hover:border-zinc-300 focus-within:border-zinc-500 sm:px-3">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">주문기간</span>
              <select name="period" defaultValue={filters.period} onChange={(event) => event.currentTarget.form?.requestSubmit()} className="w-full min-w-0 bg-transparent py-1 text-base font-semibold text-zinc-900 sm:text-xs">
                {orderPeriods.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <select name="field" aria-label="검색 옵션" defaultValue={filters.field} onChange={(event) => event.currentTarget.form?.requestSubmit()} className="min-h-10 w-full min-w-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-base font-semibold transition-colors hover:border-zinc-300 focus-visible:outline-zinc-600 sm:text-xs">
              {orderSearchFields.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label className="col-span-2 flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-zinc-600 transition-colors hover:border-zinc-300 focus-within:border-zinc-500 sm:col-span-4 sm:row-start-2 lg:col-span-1 lg:row-start-auto">
              <Search aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">검색어</span>
              <input
                type="search"
                name="q"
                defaultValue={filters.q}
                maxLength={100}
                placeholder="검색어를 입력하세요"
                className="w-full min-w-0 bg-transparent text-base text-zinc-900 outline-none sm:text-xs"
              />
            </label>
            <button type="submit" className={primaryClass}>검색</button>
            <button
              type="button"
              className={actionClass}
              onClick={(event) => {
                event.currentTarget.form?.reset()
                router.push('/orders')
              }}
            >
              검색 조건 초기화
            </button>
          </Form>
        </section>

        {awaitingPage ? (
          <OrderHistorySkeleton />
        ) : orderPageError ? (
          <section className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-700">
            <p role="alert">주문내역을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
            <button type="button" onClick={refreshOrders} className={browseClass}>다시 시도</button>
          </section>
        ) : groups.size > 0 ? (
          <div className="space-y-6">
            {Array.from(groups, ([day, dailyOrders]) => (
              <section key={day} className="space-y-3">
                <h2 className="flex items-center gap-2 px-1 text-sm font-bold text-zinc-700">
                  <CalendarDays aria-hidden="true" className="size-4 text-zinc-500" />
                  <time dateTime={day}>{orderDay.format(new Date(dailyOrders[0].ordered_at))}</time>
                </h2>
                {dailyOrders.map((order) => <OrderCard key={order.id} order={order} />)}
              </section>
            ))}
          </div>
        ) : (
          <section className="flex flex-col items-center rounded-2xl border border-zinc-200 bg-white px-5 py-12 text-center shadow-sm sm:py-16">
            <Inbox aria-hidden="true" className="mb-3 size-12 rounded-2xl bg-zinc-100 p-3 text-zinc-500" />
            {!filtered ? (
              <>
                <h2 className="text-lg font-bold">아직 수강 신청 내역이 없습니다</h2>
                <Link href="/" className={browseClass}>교과목 둘러보기</Link>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold">해당하는 주문내역이 없습니다</h2>
              </>
            )}
          </section>
        )}
        {!orderPageError && !awaitingPage && orders.length > 0 && <OrderPagination filters={filters} pageCount={pageCount} />}
      </div>
    </main>
  )
}

function OrderPagination({ filters, pageCount }: { filters: OrderFilters; pageCount: number }) {
  const first = Math.max(1, Math.min(filters.page - 2, pageCount - 4))
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => first + index)
  const href = (page: number) => orderHistoryHref({ ...filters, page })

  return (
    <nav aria-label="주문내역 페이지" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
      {filters.page > 1
        ? <Link href={href(filters.page - 1)} prefetch={false} className={actionClass}>이전</Link>
        : <button type="button" disabled className={actionClass}>이전</button>}
      {pages.map((page) => (
        <Link key={page} href={href(page)} prefetch={false} aria-current={page === filters.page ? 'page' : undefined} className={`${actionClass} aria-[current=page]:border-zinc-900 aria-[current=page]:bg-zinc-900 aria-[current=page]:text-white`}>
          {page}
        </Link>
      ))}
      {filters.page < pageCount
        ? <Link href={href(filters.page + 1)} prefetch={false} className={actionClass}>다음</Link>
        : <button type="button" disabled className={actionClass}>다음</button>}
    </nav>
  )
}

function OrderCard({ order }: { order: HistoryOrder }) {
  const { cancelOrder } = useOrder()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancellationDialog = useRef<HTMLDialogElement>(null)
  const cancellationInProgress = useRef(false)
  const headingId = useId()
  const cancellationHeadingId = useId()
  const cancellationNoticeId = useId()
  const [cancelling, startCancellation] = useTransition()
  const [cancellationError, setCancellationError] = useState('')
  const cancelled = order.status === 'cancelled'

  function cancelEnrollment() {
    if (cancelling || cancellationInProgress.current || order.status !== 'completed') return
    cancellationInProgress.current = true
    setCancellationError('')

    startCancellation(async () => {
      try {
        const cancelled = await cancelOrder(order.id)
        cancellationDialog.current?.close()
        if (cancelled) toast.success('수강 신청이 취소되었습니다')
        else toast.error('취소할 수 있는 신청을 찾지 못했습니다.')
      } catch (error) {
        setCancellationError(error instanceof Error ? error.message : '수강 신청을 취소하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      } finally {
        cancellationInProgress.current = false
      }
    })
  }

  return (
    <article className={`min-w-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm ${cancelled ? 'text-zinc-600' : ''}`}>
      <OrderSummary order={order} />
      <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200/70 px-3 py-3 sm:px-5">
        <button type="button" onClick={() => dialog.current?.showModal()} className={actionClass}>주문 상세보기</button>
        {order.status === 'completed' && (
          <button type="button" onClick={() => cancellationDialog.current?.showModal()} disabled={cancelling} className={actionClass}>
            수강 신청 취소
          </button>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
        className={`${dialogClass} max-w-2xl`}
      >
        <div className={dialogContentClass}>
          <header className="shrink-0 border-b border-zinc-100 bg-zinc-50/70 px-4 py-4 sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <h2 id={headingId} className="text-xl font-bold tracking-tight">주문 상세내역</h2>
              <button type="button" aria-label="주문 상세내역 닫기" onClick={() => dialog.current?.close()} className={`${actionClass} size-10 shrink-0 px-0`}>
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs">
              <DetailField label="주문번호" value={orderNumber(order)} />
              <DetailField label="주문일시" value={`${orderDateTime.format(new Date(order.ordered_at))} KST`} />
              <DetailField label="주문상태" value={statusLabel(order.status)} />
            </dl>
          </header>
          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            {order.order_items?.length ? (
              <ul className="space-y-3">
                {order.order_items.map((item) => (
                  <li key={item.id} className="overflow-hidden rounded-xl border border-zinc-200">
                    <h3 className="wrap-anywhere border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-bold leading-relaxed">{item.course_name}</h3>
                    <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 px-4 py-3 text-xs sm:grid-cols-2">
                      <DetailField label="담당교수" value={item.professor} />
                      <DetailField label="이수구분" value={item.course_division} />
                      <DetailField label="이수영역" value={item.course_area} />
                      <DetailField label="시간표" value={item.course_schedule} />
                      <DetailField label="학점" value={`${item.credits}학점`} />
                      <DetailField label="학점당 단가" value={item.unit_price == null ? null : `${number.format(item.unit_price)}원`} />
                      <DetailField label="수강가격" value={`${number.format(item.price)}원`} />
                    </dl>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-600">기록된 교과목이 없습니다.</p>
            )}
          </div>
          <footer className="shrink-0 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3.5 sm:px-6">
            <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <DetailField label="총 교과목 수" value={`${courseCount(order)}개`} />
              <DetailField label="총 학점" value={`${order.total_credits}학점`} />
              <DetailField label="총 수강가격" value={`${number.format(order.total_price)}원`} />
            </dl>
            <form method="dialog" className="mt-3 flex justify-end">
              <button type="submit" className={`${primaryClass} w-full sm:w-auto`}>닫기</button>
            </form>
          </footer>
        </div>
      </dialog>

      {order.status === 'completed' && (
        <dialog
          ref={cancellationDialog}
          aria-labelledby={cancellationHeadingId}
          aria-describedby={cancellationNoticeId}
          onClose={() => setCancellationError('')}
          onCancel={(event) => {
            if (cancellationInProgress.current) event.preventDefault()
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget && !cancellationInProgress.current) event.currentTarget.close()
          }}
          className={`${dialogClass} max-w-lg`}
        >
          <div className={dialogContentClass}>
            <header className="shrink-0 border-b border-zinc-100 bg-zinc-50/70 px-4 py-4 sm:px-6">
              <h2 id={cancellationHeadingId} className="text-xl font-bold tracking-tight">수강 신청을 취소하시겠습니까?</h2>
              <dl className="mt-2 text-xs">
                <DetailField label="주문번호" value={orderNumber(order)} />
              </dl>
            </header>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
              <h3 className="mb-2 text-sm font-bold">취소할 교과목</h3>
              {order.order_items?.length ? (
                <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 px-3 text-sm">
                  {order.order_items.map((item) => (
                    <li key={item.id} className="wrap-anywhere py-2.5 font-medium">{item.course_name}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-zinc-600">기록된 교과목이 없습니다.</p>
              )}
              <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <DetailField label="취소 학점" value={`${order.total_credits}학점`} />
                <DetailField label="취소 수강가격" value={`${number.format(order.total_price)}원`} />
              </dl>
              <p id={cancellationNoticeId} className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800">취소한 주문은 복구할 수 없습니다</p>
              {cancellationError && <p role="alert" className="mt-3 text-sm font-medium text-rose-800">{cancellationError}</p>}
            </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3.5 sm:px-6">
              <button type="button" onClick={() => cancellationDialog.current?.close()} disabled={cancelling} className={actionClass}>돌아가기</button>
              <button
                type="button"
                onClick={cancelEnrollment}
                disabled={cancelling}
                className={primaryClass}
              >
                {cancelling ? '취소 처리 중…' : '수강 신청 취소 확정'}
              </button>
            </footer>
          </div>
        </dialog>
      )}
    </article>
  )
}

function DetailField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <dt className="shrink-0 font-medium text-zinc-600">{label}</dt>
      <dd className="min-w-0 wrap-anywhere font-semibold text-zinc-900">{value || '기록 없음'}</dd>
    </div>
  )
}

function statusLabel(status: string) {
  return orderStatuses.find(({ value }) => value === status)?.label ?? status
}

function OrderSummary({ order }: { order: HistoryOrder }) {
  const cancelled = order.status === 'cancelled'
  const statusColor = order.status === 'completed'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border-zinc-200 bg-zinc-200/70 text-zinc-700'

  return (
    <>
      <div className={`flex flex-wrap items-start justify-between gap-2.5 border-b border-zinc-200/70 px-4 py-4 sm:px-5 ${cancelled ? 'bg-zinc-100' : 'bg-zinc-50/80'}`}>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="wrap-anywhere text-sm font-bold tracking-tight text-zinc-900">주문번호 {orderNumber(order)}</h3>
          <span className="text-xs text-zinc-600">주문일시 <time dateTime={order.ordered_at}>{orderDateTime.format(new Date(order.ordered_at))}</time> KST</span>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusColor}`}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {statusLabel(order.status)}
        </span>
      </div>
      {cancelled && (
        <p className="border-b border-zinc-200/70 px-4 py-2.5 text-xs text-zinc-600 sm:px-5">
          취소일시 {order.cancelled_at
            ? <><time dateTime={order.cancelled_at}>{orderDateTime.format(new Date(order.cancelled_at))}</time> KST</>
            : '기록 없음'}
        </p>
      )}
      {order.order_items && order.order_items.length > 0 && (
        <ul className="divide-y divide-zinc-100 px-4 sm:px-5">
          {order.order_items.map((item) => (
            <li key={item.id} className="grid min-w-0 gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-bold leading-relaxed text-zinc-900">{item.course_name}</p>
                <p className="mt-0.5 wrap-anywhere text-xs text-zinc-600">{item.professor ? `${item.professor} 교수` : '담당교수 미정'}</p>
                <p className="mt-1 wrap-anywhere text-xs text-zinc-600">
                  이수구분 {item.course_division || '기록 없음'} · 이수영역 {item.course_area || '기록 없음'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:justify-end">
                <CreditBadge credits={item.credits} />
                <span className="font-bold tabular-nums">{number.format(Number(item.price))}원</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3.5 text-xs text-zinc-600 sm:px-5">
        <span>{courseCount(order)}개 교과목 · <strong className="text-sm font-bold tabular-nums text-zinc-900">{order.total_credits}학점</strong></span>
        <span>총 수강가격 <strong className="ml-1 text-sm font-bold tabular-nums text-zinc-900">{number.format(Number(order.total_price))}원</strong></span>
      </div>
    </>
  )
}
