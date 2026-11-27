'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, Search } from 'lucide-react'

type Member = { id: string; display_name: string | null; email: string | null; created_at: string; orderCount: number; totalPaid: string }
type Order = { id: string; order_number: string | null; ordered_at: string; total_price: string; status: string; order_items: { id: string; course_name: string }[] }
type List = { members: Member[]; total: number }
const api = '/api/admin/users'
const pageSize = 20
const number = new Intl.NumberFormat('ko-KR')
const time = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })
const secondary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50'
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-indigo-800 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700'

function formatDate(value: string) { return `${time.format(new Date(value))} KST` }
function formatWon(value: string) { return `${number.format(BigInt(value))}원` }

async function readJson(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message)
  return data
}

export default function AdminUsersPage() {
  const [filters, setFilters] = useState({ q: '', page: 1 })
  const [result, setResult] = useState<List>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Member | null>(null)
  const [history, setHistory] = useState<{ orders?: Order[]; error?: string }>({})
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ q: filters.q, page: String(filters.page) })
    readJson(`${api}?${params}`, controller.signal)
      .then((data: List) => {
        if (controller.signal.aborted) return
        const last = Math.max(1, Math.ceil(data.total / pageSize))
        if (filters.page > last) {
          setFilters((current) => ({ ...current, page: last }))
          return
        }
        setResult(data)
        setLoading(false)
      })
      .catch((reason) => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : '회원 목록을 불러오지 못했습니다.')
        setLoading(false)
      })
    return () => controller.abort()
  }, [filters])

  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    readJson(`${api}?userId=${encodeURIComponent(selected.id)}`, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setHistory({ orders: data.orders }) })
      .catch(() => { if (!controller.signal.aborted) setHistory({ error: '수강신청 내역을 불러오지 못했습니다.' }) })
    return () => controller.abort()
  }, [selected])

  function load(q: string, page: number) {
    setError('')
    setLoading(true)
    setFilters({ q, page })
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    load(String(new FormData(event.currentTarget).get('q') ?? '').trim(), 1)
  }

  function openMember(member: Member) {
    setHistory({})
    setSelected(member)
    dialog.current?.showModal()
  }

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / pageSize))
  const firstPage = Math.max(1, Math.min(filters.page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"><ArrowLeft aria-hidden="true" className="size-4" /> 대시보드</Link>
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">회원 관리</h2>
      <form onSubmit={search} className="flex flex-wrap gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
        <input type="search" name="q" maxLength={100} aria-label="이름 또는 이메일" placeholder="이름 또는 이메일"
          className="min-h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 px-3 text-sm focus:outline-slate-600" />
        <button type="submit" className={primary}><Search aria-hidden="true" className="size-4" /> 검색</button>
      </form>

      <section aria-label="전체 회원 목록" aria-busy={loading} className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {loading ? <p role="status" className="p-8 text-center text-sm text-zinc-600">회원 목록을 불러오는 중입니다…</p>
          : error ? <div className="space-y-3 p-8 text-center text-sm"><p role="alert">{error}</p><button type="button" onClick={() => load(filters.q, filters.page)} className={secondary}>다시 시도</button></div>
          : !result?.members.length ? <p className="p-8 text-center text-sm text-zinc-600">해당하는 회원이 없습니다.</p>
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-600">
                <tr>{['이름', '이메일', '가입일시', '수강신청 횟수', '총 결제금액'].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-4 py-3">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {result.members.map((member) => (
                  <tr key={member.id} onClick={() => openMember(member)} className="cursor-pointer hover:bg-zinc-50">
                    <th scope="row" className="px-4 py-3">
                      <button type="button" aria-haspopup="dialog" onClick={(event) => { event.stopPropagation(); openMember(member) }} className="font-semibold hover:underline">
                        {member.display_name || '이름 없음'}
                      </button>
                    </th>
                    <td className="max-w-64 wrap-anywhere px-4 py-3 text-zinc-700">{member.email || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-zinc-700"><time dateTime={member.created_at}>{formatDate(member.created_at)}</time></td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{number.format(member.orderCount)}회</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">{formatWon(member.totalPaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </section>

      {!loading && !error && totalPages > 1 && (
        <nav aria-label="회원 목록 페이지" className="flex flex-wrap justify-center gap-1.5">
          <button type="button" className={secondary} disabled={filters.page === 1} onClick={() => load(filters.q, filters.page - 1)}><ChevronLeft aria-hidden="true" className="size-4" /> 이전</button>
          {pages.map((page) => <button type="button" key={page} className={page === filters.page ? primary : secondary} aria-current={page === filters.page ? 'page' : undefined} onClick={() => load(filters.q, page)}>{page}</button>)}
          <button type="button" className={secondary} disabled={filters.page === totalPages} onClick={() => load(filters.q, filters.page + 1)}>다음 <ChevronRight aria-hidden="true" className="size-4" /></button>
        </nav>
      )}

      <dialog ref={dialog} aria-labelledby="member-history-title" onClose={() => setSelected(null)}
        className="m-auto w-[calc(100%_-_2rem)] max-w-xl overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl backdrop:bg-black/55">
        {selected && <div className="flex max-h-[min(85dvh,46rem)] flex-col">
          <header className="border-b border-zinc-100 bg-zinc-50 p-5">
            <h3 id="member-history-title" className="text-xl font-bold">회원 수강신청 내역</h3>
            <p className="mt-1 wrap-anywhere text-sm text-zinc-600">{selected.display_name || selected.email || '이름 없음'}</p>
          </header>
          <div className="min-h-0 space-y-3 overflow-y-auto p-5">
            {history.error ? <p role="alert" className="text-sm text-rose-700">{history.error}</p>
              : !history.orders ? <p role="status" className="text-sm text-zinc-600">수강신청 내역을 불러오는 중입니다…</p>
              : !history.orders.length ? <p className="text-sm text-zinc-600">수강신청 내역이 없습니다.</p>
              : history.orders.map((order) => (
                <article key={order.id} className="rounded-xl border border-zinc-200 p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="wrap-anywhere text-xs font-semibold">주문번호 {order.order_number ?? order.id}</h4>
                    <span className="font-bold tabular-nums">{formatWon(order.total_price)}</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600"><time dateTime={order.ordered_at}>{formatDate(order.ordered_at)}</time>
                    {order.status === 'cancelled' && <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5">취소</span>}
                  </p>
                  {order.order_items.length ? <ul className="mt-2 list-disc space-y-1 border-t border-zinc-100 pl-5 pt-2 text-xs">
                    {order.order_items.map((item) => <li key={item.id} className="wrap-anywhere">{item.course_name}</li>)}
                  </ul> : <p className="mt-2 text-xs text-zinc-600">교과목 기록이 없습니다.</p>}
                </article>
              ))}
          </div>
          <footer className="flex justify-end border-t border-zinc-100 p-4"><button type="button" onClick={() => dialog.current?.close()} className={secondary}>닫기</button></footer>
        </div>}
      </dialog>
    </main>
  )
}
