'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCart } from '@/contexts/CartContext'
import { useOrder } from '@/contexts/OrderContext'

function ProcessingPayment() {
  return (
    <div role="status" className="flex items-center gap-3 text-sm font-medium text-zinc-700">
      <Loader2 aria-hidden="true" className="size-5 motion-safe:animate-spin" />
      결제를 처리하고 있습니다...
    </div>
  )
}

function ConfirmPayment() {
  const params = useSearchParams()
  const router = useRouter()
  const { refreshCart } = useCart()
  const { refreshOrders } = useOrder()
  const [failed, setFailed] = useState(false)
  const paymentKey = params.get('paymentKey')
  const orderId = params.get('orderId')
  const amountText = params.get('amount')
  const amount = Number(amountText)
  const valid = Boolean(paymentKey && orderId && amountText && /^\d+$/.test(amountText) && Number.isSafeInteger(amount) && amount > 0)

  useEffect(() => {
    if (!valid) return
    let active = true
    let redirectTimer: ReturnType<typeof setTimeout> | undefined

    async function confirm() {
      try {
        const response = await fetch('/api/payment/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentKey, orderId, amount }),
        })
        if (!response.ok) throw new Error('Payment confirmation failed')
        const result = await response.json()
        if (result.orderId !== orderId || result.status !== 'DONE') throw new Error('Incomplete payment confirmation')
        if (!active) return

        refreshCart()
        refreshOrders()
        toast.success('수강 신청이 완료되었습니다!')
        redirectTimer = setTimeout(() => router.replace('/orders'), 1500)
      } catch {
        if (active) setFailed(true)
      }
    }

    void confirm()
    return () => {
      active = false
      clearTimeout(redirectTimer)
    }
  }, [amount, orderId, paymentKey, refreshOrders, refreshCart, router, valid])

  if (failed || !valid) {
    return <p role="alert" className="text-center text-sm font-medium text-zinc-900">결제 처리에 실패했습니다. 기초교육원으로 문의해주세요.</p>
  }
  return <ProcessingPayment />
}

export default function PaymentSuccessPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-zinc-100 p-4">
      <section aria-label="결제 처리" className="grid min-h-36 w-full max-w-md place-items-center rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <Suspense fallback={<ProcessingPayment />}>
          <ConfirmPayment />
        </Suspense>
      </section>
    </main>
  )
}
