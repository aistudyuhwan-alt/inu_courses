'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, CalendarDays, CalendarRange, Calendar, Download, Wallet } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { SalesSummary } from './sales'

const endpoint = '/api/admin/stats'
const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const button = 'rounded-xl bg-indigo-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
const numberFormat = new Intl.NumberFormat('ko-KR')
const won = (value: string) => numberFormat.format(BigInt(value)) + '원'
const cards = [
  { key: 'today', label: '오늘 매출', Icon: CalendarDays },
  { key: 'week', label: '이번 주 매출', Icon: CalendarRange },
  { key: 'month', label: '이번 달 매출', Icon: Calendar },
  { key: 'all', label: '전체 매출', Icon: Wallet },
] as const
const divisionColors: Record<string, string> = {
  '학문의 기초': '#0f172a', '핵심교양': '#2563eb', '심화교양': '#0891b2', '미분류': '#71717a',
}

function DivisionChart({ divisions, metric, title }: {
  divisions: SalesSummary['divisions']
  metric: 'count' | 'revenue'
  title: string
}) {
  const data = divisions.map(({ label, count, revenue }) => ({
    label, count, revenue, value: metric === 'count' ? count : Number(revenue),
    fill: divisionColors[label],
  }))
  const total = data.reduce((sum, { value }) => sum + value, 0)
  return (
    <figure className="min-w-0 rounded-xl border border-slate-100 p-3">
      <figcaption className="font-semibold text-slate-800">{title}</figcaption>
      {total > 0 ? (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 208 }}>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="label" outerRadius="82%" isAnimationActive={false} />
              <Tooltip formatter={(_, __, entry) => metric === 'count'
                ? numberFormat.format(entry.payload.count) + '건'
                : won(entry.payload.revenue)} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="grid h-52 place-items-center text-sm text-slate-500">집계된 데이터가 없습니다.</p>}
      <ul className="space-y-2 text-sm">
        {data.map(({ label, fill, value, count, revenue }) => (
          <li key={label} className="flex flex-wrap items-center justify-between gap-x-2 text-slate-700">
            <span className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full" style={{ background: fill }} />{label}</span>
            <span className="font-medium tabular-nums">{metric === 'count' ? numberFormat.format(count) + '건' : won(revenue)} · {total ? ((value / total) * 100).toFixed(1) : '0'}%</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export default function AdminStatsPage() {
  const [summary, setSummary] = useState<SalesSummary | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message)
        if (!controller.signal.aborted) setSummary(data)
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : '매출 현황을 불러오지 못했습니다.')
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt])

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (exporting) return
    setExportError('')
    setExporting(true)
    try {
      const params = new URLSearchParams({ format: 'csv', start, end })
      const response = await fetch(endpoint + '?' + params)
      if (!response.ok) throw new Error((await response.json()).message)
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = 'settlement-' + start + '-' + end + '.csv'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      dialog.current?.close()
    } catch (error) {
      setExportError(error instanceof Error ? error.message : '정산 데이터를 내려받지 못했습니다.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-6 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-950"><ArrowLeft aria-hidden size={16} /> 관리자 대시보드</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">정산 및 매출 현황</h1>
          <p className="mt-2 text-sm text-slate-600">수강 신청 완료 주문 기준 · 한국 시간</p>
        </div>
        <button type="button" className={button + ' inline-flex items-center gap-2'} onClick={() => {
          setExportError('')
          dialog.current?.showModal()
        }}><Download aria-hidden size={16} /> 정산 데이터 다운로드</button>
      </header>

      {error && (
        <div className={panel + ' flex flex-wrap items-center gap-4'}>
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button className={button} onClick={() => { setError(''); setAttempt((value) => value + 1) }}>다시 시도</button>
        </div>
      )}
      {!error && !summary && <p className={panel} role="status">매출 현황을 불러오는 중입니다.</p>}
      {summary && (
        <>
          <section aria-label="기간별 매출 요약" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(({ key, label, Icon }) => (
              <article className={panel} key={key}>
                <h2 className="flex items-center gap-2 text-sm font-medium text-slate-600"><Icon aria-hidden size={18} /> {label}</h2>
                <p className="mt-3 break-all text-2xl font-bold tabular-nums">{won(summary.totals[key])}</p>
              </article>
            ))}
          </section>
          <section className={panel}>
            <h2 className="text-lg font-semibold">월별 매출</h2>
            <p className="mb-4 text-sm text-slate-600">최근 6개월</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 256 }}>
                <BarChart data={summary.months.map(({ month, amount }) => ({ month, amount, value: Number(amount) }))}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" tickFormatter={(month: string) => Number(month.slice(5)) + '월'} tick={{ fontSize: 12 }} />
                  <YAxis width={48} allowDecimals={false} tick={{ fontSize: 11 }} tickFormatter={(value: number) => new Intl.NumberFormat('ko-KR', { notation: 'compact' }).format(value)} />
                  <Tooltip labelFormatter={(month) => month + ' 매출'} formatter={(_, __, entry) => [won(entry.payload.amount), '매출']} />
                  <Bar dataKey="value" fill="#4338ca" radius={[4, 4, 0, 0]} maxBarSize={54} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className={panel}>
            <h2 className="mb-4 text-lg font-semibold">이수구분별 수강신청 현황</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <DivisionChart divisions={summary.divisions} metric="count" title="신청 건수 비율" />
              <DivisionChart divisions={summary.divisions} metric="revenue" title="매출 비율" />
            </div>
          </section>
          <section className={panel}>
            <h2 id="popular-title" className="mb-4 text-lg font-semibold">인기 교과목 TOP 10</h2>
            {summary.popular.length ? (
              <div role="region" aria-labelledby="popular-title" tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[38rem] text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>{['순위', '교과목명', '담당교수', '신청 횟수', '총 수강가격'].map((label) => <th scope="col" key={label} className="px-3 py-3">{label}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.popular.map(({ key, name, professor, count, revenue }, index) => (
                      <tr key={key}><td className="px-3 py-3">{index + 1}</td><th scope="row" className="max-w-72 px-3 py-3 font-medium [overflow-wrap:anywhere]">{name}</th>
                        <td className="px-3 py-3">{professor || '—'}</td><td className="whitespace-nowrap px-3 py-3 tabular-nums">{numberFormat.format(count)}건</td>
                        <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{won(revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="py-4 text-sm text-slate-600">완료된 수강 신청 내역이 없습니다.</p>}
          </section>
        </>
      )}

      <dialog ref={dialog} aria-labelledby="export-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 p-6 shadow-xl backdrop:bg-slate-950/50" onCancel={(event) => {
        if (exporting) event.preventDefault()
      }}>
        <form onSubmit={download} className="space-y-4">
          <h2 id="export-title" className="text-lg font-semibold">정산 데이터 다운로드</h2>
          <p className="text-sm text-slate-600">한국 시간 기준으로 시작일과 종료일을 포함하며, 모든 주문 상태를 내보냅니다.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-sm font-medium">시작일
              <input type="date" required max={end || undefined} value={start} onChange={(event) => setStart(event.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 p-2" />
            </label>
            <label className="min-w-0 text-sm font-medium">종료일
              <input type="date" required min={start || undefined} value={end} onChange={(event) => setEnd(event.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 p-2" />
            </label>
          </div>
          {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={exporting} onClick={() => dialog.current?.close()} className="rounded-xl border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100 disabled:opacity-50">닫기</button>
            <button disabled={exporting} className={button}>{exporting ? '다운로드 중…' : 'CSV 다운로드'}</button>
          </div>
        </form>
      </dialog>
    </main>
  )
}
