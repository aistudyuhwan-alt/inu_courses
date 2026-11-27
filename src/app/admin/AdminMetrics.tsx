'use client'

import { useEffect, useState } from 'react'
import { BookOpen, CalendarCheck, Clock, Users, Wallet } from 'lucide-react'

type Metrics = { courses: number; members: number; orders: number; revenue: string }

const cards = [
  { key: 'courses', label: '전체 교과목 수', unit: '개', Icon: BookOpen },
  { key: 'members', label: '전체 회원 수', unit: '명', Icon: Users },
  { key: 'orders', label: '오늘 수강신청 건수', unit: '건', Icon: CalendarCheck },
  { key: 'revenue', label: '이번 달 총 매출', unit: '원', Icon: Wallet },
] as const

const number = new Intl.NumberFormat('ko-KR')
const time = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
})

function readPreviousAccess() {
  try {
    const value = window.sessionStorage.getItem('adminPreviousAccess')
    return value && Number.isFinite(Date.parse(value)) ? value : null
  } catch {
    return null
  }
}

export function AdminMetrics() {
  const [previousAccess] = useState(readPreviousAccess)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined

    async function update() {
      try {
        const response = await fetch('/api/admin/metrics', { cache: 'no-store', signal: controller.signal })
        if (!response.ok) throw new Error('Metrics request failed')
        const data: Metrics = await response.json()
        if (!controller.signal.aborted) {
          setMetrics(data)
          setError(false)
        }
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(update, 30_000)
      }
    }

    void update()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [revision])

  return (
    <section aria-label="주요 현황" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h3 className="text-sm font-bold text-zinc-800">주요 현황</h3>
        <p className="inline-flex items-center gap-1.5 text-xs text-zinc-600">
          <Clock aria-hidden="true" className="size-3.5" />
          마지막 접속 {previousAccess ? <time dateTime={previousAccess}>{time.format(new Date(previousAccess))} KST</time> : '기록 없음'}
        </p>
      </div>
      <dl aria-busy={!metrics && !error} className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {cards.map(({ key, label, unit, Icon }) => (
          <div key={key} className="min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm sm:p-4">
            <Icon aria-hidden="true" className="mb-3 size-8 rounded-lg border border-zinc-200 bg-indigo-50 p-1.5 text-indigo-800" />
            <dt className="text-xs font-medium text-zinc-600">{label}</dt>
            <dd className="mt-1 wrap-anywhere text-xl font-bold tabular-nums tracking-tight sm:text-2xl">
              {metrics ? <>
                {number.format(key === 'revenue' ? BigInt(metrics.revenue) : metrics[key])}
                <span className="ml-1 text-xs font-semibold text-zinc-500">{unit}</span>
              </> : '—'}
            </dd>
          </div>
        ))}
      </dl>
      {error && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-xs">
          <p role="alert" className="text-rose-800">현황을 갱신하지 못했습니다.</p>
          <button type="button" onClick={() => setRevision((value) => value + 1)} className="rounded-md px-2 py-1 font-semibold text-zinc-700 hover:bg-zinc-200">
            다시 시도
          </button>
        </div>
      )}
    </section>
  )
}
