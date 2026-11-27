'use client'

import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, Download, Search } from 'lucide-react'
import { toast } from 'sonner'
import { AdminConfirmation } from '../AdminConfirmation'

type Order = { id: string; order_number: string | null; ordered_at: string; display_name: string; total_credits: number; total_price: string; status: string }
type Item = { id: string; course_name: string; professor: string | null; credits: number; price: string }
const api = '/api/admin/orders'
const money = new Intl.NumberFormat('ko-KR')
const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })
const control = 'min-h-10 min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm focus:outline-slate-600'
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-800 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
const heading = ['주문번호', '신청자명', '신청일시', '총 학점', '총 금액', '상태', '상태 변경']

function orderNumber(order: Order) { return (order.order_number ?? order.id).slice(0, 8) }
function formatDate(value: string) { return `${date.format(new Date(value))} KST` }
function formatMoney(value: string) { return `${money.format(BigInt(value))}원` }
function statusLabel(status: string) { return status === 'completed' ? '완료' : status === 'cancelled' ? '취소' : '대기' }

function exportCsv(orders: Order[]) {
  function cell(value: string | number) {
    let text = String(value)
    if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  const rows = [heading.slice(0, 6), ...orders.map((order) => [
    orderNumber(order), order.display_name, formatDate(order.ordered_at), order.total_credits, order.total_price, statusLabel(order.status),
  ])]
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '수강신청-내역.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function readJson(url: string, options?: RequestInit) {
  const res = await fetch(url, options)
  const data = await res.json()
  if (!res.ok) throw new Error(data.message)
  return data
}

export default function AdminOrdersPage() {
  const [filters, setFilters] = useState({ start: '', end: '', status: '', q: '' })
  const [revision, setRevision] = useState(0)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [details, setDetails] = useState<{ id: string; items?: Item[]; error?: string }>()
  const [changing, setChanging] = useState<string | null>(null)
  const [pendingStatus, setPendingStatus] = useState<{ order: Order; status: string }>()
  const [changeError, setChangeError] = useState('')
  const confirmDialog = useRef<HTMLDialogElement>(null)
  const sending = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    readJson(`${api}?${new URLSearchParams(filters)}`, { signal: controller.signal, cache: 'no-store' })
      .then((data) => { if (!controller.signal.aborted) setOrders(data.orders) })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message || '주문 목록을 불러오지 못했습니다.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [filters, revision])

  useEffect(() => {
    if (!expanded) return
    const controller = new AbortController()
    readJson(`${api}?orderId=${encodeURIComponent(expanded)}`, { signal: controller.signal, cache: 'no-store' })
      .then((data) => { if (!controller.signal.aborted) setDetails({ id: expanded, items: data.items }) })
      .catch((err) => { if (!controller.signal.aborted) setDetails({ id: expanded, error: err.message || '주문 상세를 불러오지 못했습니다.' }) })
    return () => controller.abort()
  }, [expanded])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setLoading(true)
    setExpanded(null)
    setFilters({ start: String(form.get('start')), end: String(form.get('end')), status: String(form.get('status')), q: String(form.get('q')) })
  }

  function requestStatusChange(order: Order, status: string) {
    if (status === order.status) return
    setChangeError('')
    setPendingStatus({ order, status })
    confirmDialog.current?.showModal()
  }

  async function changeStatus() {
    if (sending.current || !pendingStatus) return
    const { order, status } = pendingStatus
    sending.current = true
    setChanging(order.id)
    setChangeError('')
    try {
      await readJson(api, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, status, previous: order.status }),
      })
      setOrders((current) => current.flatMap((entry) => entry.id !== order.id ? [entry] : filters.status && filters.status !== status ? [] : [{ ...entry, status }]))
      confirmDialog.current?.close()
      toast.success('주문 상태를 변경했습니다.')
    } catch (error) {
      setChangeError(error instanceof Error ? error.message : '주문 상태를 변경하지 못했습니다.')
    } finally {
      sending.current = false
      setChanging(null)
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"><ArrowLeft aria-hidden="true" className="size-4" /> 대시보드</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">수강신청 내역 조회</h2>
        <button className={button} type="button" disabled={loading || Boolean(error) || !orders.length || changing !== null} onClick={() => exportCsv(orders)}>
          <Download aria-hidden="true" className="size-4" /> 엑셀 다운로드
        </button>
      </header>
      <form onSubmit={search} className="flex flex-wrap items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
        <label className="grid gap-1 text-xs font-semibold text-zinc-700">시작일<input type="date" name="start" className={control} /></label>
        <label className="grid gap-1 text-xs font-semibold text-zinc-700">종료일<input type="date" name="end" className={control} /></label>
        <label className="grid gap-1 text-xs font-semibold text-zinc-700">상태
          <select name="status" className={control}><option value="">전체</option><option value="completed">완료</option><option value="cancelled">취소</option></select>
        </label>
        <label className="grid min-w-36 flex-1 gap-1 text-xs font-semibold text-zinc-700">신청자명
          <input type="search" name="q" maxLength={100} placeholder="이름으로 검색" className={control} />
        </label>
        <button type="submit" disabled={changing !== null} className={button}><Search aria-hidden="true" className="size-4" /> 검색</button>
      </form>

      <section aria-label="전체 주문 목록" aria-busy={loading} className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {loading ? <p role="status" className="p-8 text-center text-sm text-zinc-600">수강신청 내역을 불러오는 중입니다…</p>
        : error ? <div className="space-y-3 p-8 text-center text-sm"><p role="alert">{error}</p><button type="button" className={button}
          onClick={() => { setError(''); setLoading(true); setRevision((n) => n + 1) }}>다시 시도</button></div>
        : !orders.length ? <p className="p-8 text-center text-sm text-zinc-600">해당하는 수강신청 내역이 없습니다.</p>
        : <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-600"><tr>{heading.map((label) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((order) => {
                const open = expanded === order.id
                const toggle = () => { setDetails(undefined); setExpanded(open ? null : order.id) }
                return (
                  <Fragment key={order.id}>
                    <tr onClick={toggle} className="cursor-pointer hover:bg-zinc-50">
                      <th scope="row" className="px-3 py-3">
                        <button type="button" aria-expanded={open} aria-controls={open ? `items-${order.id}` : undefined} title={order.order_number ?? order.id}
                          onClick={(event) => { event.stopPropagation(); toggle() }} className="inline-flex items-center gap-1.5 font-mono font-semibold hover:text-slate-600">
                          <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
                          {orderNumber(order)}
                        </button>
                      </th>
                      <td className="px-3 py-3">{order.display_name || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3"><time dateTime={order.ordered_at}>{formatDate(order.ordered_at)}</time></td>
                      <td className="px-3 py-3">{order.total_credits}학점</td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{formatMoney(order.total_price)}</td>
                      <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${order.status === 'completed' ? 'bg-emerald-50 text-emerald-800' : 'bg-zinc-100 text-zinc-700'}`}>{statusLabel(order.status)}</span></td>
                      <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                        <select aria-label={`주문 ${orderNumber(order)} 상태 변경`} value={order.status} disabled={changing !== null || order.status === 'pending'}
                          onChange={(event) => requestStatusChange(order, event.target.value)} className={`${control} min-h-8 text-xs disabled:opacity-50`}>
                          {order.status === 'pending' && <option value="pending">대기</option>}
                          <option value="completed">완료</option><option value="cancelled">취소</option>
                        </select>
                      </td>
                    </tr>
                    {open && <tr id={`items-${order.id}`}><td colSpan={7} className="bg-zinc-50 px-5 py-4">
                      {details?.id !== order.id ? <p role="status" className="text-xs text-zinc-600">교과목을 불러오는 중입니다…</p>
                      : details.error ? <p role="alert" className="text-xs text-rose-700">{details.error}</p>
                      : details.items?.length ? <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                        {details.items.map((item) => <li key={item.id} className="grid grid-cols-[2fr_1fr_auto_auto] gap-4 px-4 py-2.5 text-xs">
                          <strong>{item.course_name}</strong><span>{item.professor || '—'}</span><span>{item.credits}학점</span><span>{formatMoney(item.price)}</span>
                        </li>)}
                      </ul> : <p className="text-xs text-zinc-600">신청한 교과목 기록이 없습니다.</p>}
                    </td></tr>}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>}
      </section>
      <AdminConfirmation dialogRef={confirmDialog} title="주문 상태를 변경하시겠습니까?" busy={changing !== null} error={changeError}
        onClose={() => setPendingStatus(undefined)} onConfirm={() => void changeStatus()}>
        {pendingStatus && (
          <p>주문 <strong>{pendingStatus.order.order_number ?? pendingStatus.order.id}</strong>의 상태를 {statusLabel(pendingStatus.order.status)}에서 <strong>{statusLabel(pendingStatus.status)}</strong>(으)로 변경합니다.</p>
        )}
      </AdminConfirmation>
    </main>
  )
}
