'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowUpRight, LogOut, ShieldCheck } from 'lucide-react'
import { signOutAdmin } from './actions'

function subscribeToStorage(notify: () => void) {
  window.addEventListener('storage', notify)
  return () => window.removeEventListener('storage', notify)
}

function readAdminAuth() {
  try {
    return window.sessionStorage.getItem('adminAuth') === 'true'
  } catch {
    return false
  }
}

export function AdminLoading() {
  return <p role="status" className="p-6 text-sm text-zinc-600">관리자 인증 확인 중…</p>
}

export function AdminAccess({ children }: { children: ReactNode }) {
  const router = useRouter()
  const authorized = useSyncExternalStore(subscribeToStorage, readAdminAuth, () => null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (authorized === false && !signingOut) router.replace('/')
  }, [authorized, router, signingOut])

  async function logout() {
    setSigningOut(true)
    try {
      window.sessionStorage.removeItem('adminAuth')
      window.sessionStorage.removeItem('adminPreviousAccess')
    } finally {
      try {
        await signOutAdmin()
      } catch (error) {
        console.error('Admin session logout failed:', error)
      } finally {
        window.location.replace('/')
      }
    }
  }

  if (authorized !== true || signingOut) return <AdminLoading />

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900">
      <header className="border-b border-slate-700/70 bg-indigo-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-indigo-700 bg-indigo-900 text-indigo-100">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <h1 className="text-base font-bold tracking-tight sm:text-lg">기초교육원 관리자</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-indigo-900 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2">
              메인으로 돌아가기
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
            <button type="button" onClick={logout} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 text-xs font-semibold transition-colors hover:border-slate-500 hover:bg-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2">
              <LogOut aria-hidden="true" className="size-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
