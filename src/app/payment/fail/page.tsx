'use client'

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CircleAlert } from 'lucide-react'
import styles from './payment-fail.module.css'

function FailureNotice() {
  const params = useSearchParams()
  const router = useRouter()
  const message = params.get('message')?.trim().slice(0, 300) ||
    (params.get('code') === 'PAY_PROCESS_CANCELED' ? '결제가 취소되었습니다.' : '다시 시도해 주세요.')

  useEffect(() => {
    const timer = setTimeout(() => router.replace('/cart'), 3000)
    return () => clearTimeout(timer)
  }, [router])

  return (
    <div role="alert" className={`${styles.notice} fixed inset-x-4 top-4 z-50 mx-auto flex max-w-lg items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900 shadow-lg`}>
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-anywhere">결제에 실패했습니다: {message}</span>
    </div>
  )
}

export default function PaymentFailPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-zinc-100 p-4">
      <Suspense fallback={null}>
        <FailureNotice />
      </Suspense>
      <p className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center text-sm font-semibold text-zinc-700 shadow-sm">
        잠시 후 장바구니로 돌아갑니다...
      </p>
    </main>
  )
}
