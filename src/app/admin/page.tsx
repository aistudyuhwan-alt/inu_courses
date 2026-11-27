'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, BookOpen, ChartNoAxesCombined, ClipboardList, LayoutDashboard, Users } from 'lucide-react'
import { AdminMetrics } from './AdminMetrics'

const dashboard = { id: 'dashboard', title: '대시보드', Icon: LayoutDashboard }
const sections = [
  { id: 'courses', title: '교과목 관리', description: '교과목 정보와 수강가격을 관리하는 메뉴입니다.', Icon: BookOpen },
  { id: 'orders', title: '수강신청 내역 조회', description: '교과목 신청 내역과 주문 상태를 확인하는 메뉴입니다.', Icon: ClipboardList },
  { id: 'members', title: '회원 관리', description: '서비스에 가입한 회원 정보를 관리하는 메뉴입니다.', Icon: Users },
  { id: 'sales', title: '정산 및 매출 현황', description: '결제 내역과 정산 현황을 확인하는 메뉴입니다.', Icon: ChartNoAxesCombined },
] as const
const menu = [dashboard, ...sections]

export default function AdminPage() {
  const router = useRouter()
  const [selected, setSelected] = useState(dashboard.id)
  const section = sections.find(({ id }) => id === selected)
  const title = section?.title ?? dashboard.title

  function openSection(id: string) {
    if (id === 'courses') router.push('/admin/courses')
    else if (id === 'orders') router.push('/admin/orders')
    else if (id === 'members') router.push('/admin/users')
    else if (id === 'sales') router.push('/admin/stats')
    else setSelected(id)
  }

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 sm:px-6 sm:py-7 md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
      <aside className="min-w-0 self-start rounded-2xl border border-zinc-200/80 bg-white p-2 shadow-sm md:p-3">
        <nav aria-label="관리자 메뉴" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {menu.map(({ id, title, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={selected === id}
              aria-controls="admin-content"
              onClick={() => openSection(id)}
              className="inline-flex min-h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 text-left text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-slate-700 focus-visible:-outline-offset-2 aria-pressed:bg-indigo-800 aria-pressed:text-white md:w-full"
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {title}
            </button>
          ))}
        </nav>
      </aside>

      <main id="admin-content" aria-labelledby="admin-content-title" className="min-w-0 space-y-5">
        <header className="px-1">
          <h2 id="admin-content-title" className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          {section && <p className="mt-2 text-sm leading-relaxed text-zinc-600">{section.description}</p>}
        </header>

        {section ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-200/80 bg-white px-5 py-10 text-center shadow-sm">
            <section.Icon aria-hidden="true" className="size-10 rounded-xl border border-zinc-200 bg-zinc-50 p-2 text-zinc-600" />
            <p className="text-sm font-medium text-zinc-600">이 메뉴의 관리 기능은 준비 중입니다.</p>
          </div>
        ) : (
          <>
            <AdminMetrics />
            <div className="grid gap-3 sm:grid-cols-2">
              {sections.map(({ id, title, description, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => openSection(id)}
                  className="group min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-slate-700 sm:p-5"
                >
                  <span className="flex items-center justify-between gap-3">
                    <Icon aria-hidden="true" className="size-9 rounded-xl border border-zinc-200 bg-indigo-50 p-2 text-indigo-800" />
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-zinc-500 transition-transform motion-safe:group-hover:translate-x-0.5" />
                  </span>
                  <span className="mt-3 block text-sm font-bold text-zinc-900">{title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-zinc-600">{description}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
