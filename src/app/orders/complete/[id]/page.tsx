import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

type Props = { params: Promise<{ id: string }> }

export default function OrderCompletePage({ params }: Props) {
  return (
    <main className="grid min-h-screen place-items-center bg-zinc-100 px-3 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={
        <div role="status" className="w-full max-w-xl space-y-5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm motion-safe:animate-pulse sm:p-8">
          <span className="sr-only">주문 정보를 확인하고 있습니다.</span>
          <div aria-hidden="true" className="size-12 rounded-2xl bg-zinc-100" />
          <div aria-hidden="true" className="h-8 w-2/3 rounded-lg bg-zinc-100" />
          <div aria-hidden="true" className="h-36 rounded-2xl bg-zinc-100" />
          <div aria-hidden="true" className="h-11 rounded-xl bg-zinc-100" />
        </div>
      }>
        <OrderReceipt params={params} />
      </Suspense>
    </main>
  )
}

async function OrderReceipt({ params }: Props) {
  await connection()
  const { id } = await params
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: order, error } = await supabase
    .from('orders')
    .select('order_number, total_courses, total_credits, total_price, status')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) throw new Error('Failed to load order receipt')
  if (!order) notFound()
  if (order.status !== 'completed') redirect('/orders')

  return (
    <section aria-labelledby="receipt-title" className="w-full min-w-0 max-w-xl overflow-hidden rounded-3xl border border-zinc-200/80 bg-white text-zinc-900 shadow-sm">
      <header className="border-b border-zinc-100 px-5 py-6 sm:px-8 sm:py-8">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
          <CheckCircle2 aria-hidden="true" className="size-7" />
        </div>
        <h1 id="receipt-title" className="text-2xl font-bold tracking-tight sm:text-3xl">수강 신청 완료</h1>
        <dl className="mt-4 flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <dt className="shrink-0 text-zinc-600">주문번호</dt>
          <dd className="min-w-0 wrap-anywhere font-semibold tabular-nums">{order.order_number}</dd>
        </dl>
      </header>
      <div className="px-5 py-6 sm:px-8 sm:py-7">
        <dl aria-label="수강 신청 요약" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 text-sm">
          <div className="min-w-0 bg-zinc-50 p-3.5 sm:p-4">
            <dt className="text-xs leading-relaxed text-zinc-600">총 신청 교과목 수</dt>
            <dd className="mt-1 font-bold tabular-nums">{order.total_courses}개</dd>
          </div>
          <div className="min-w-0 bg-zinc-50 p-3.5 sm:p-4">
            <dt className="text-xs leading-relaxed text-zinc-600">총 신청 학점</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{order.total_credits}학점</dd>
          </div>
          <div className="col-span-2 flex min-w-0 flex-wrap items-baseline justify-between gap-2 bg-zinc-50 p-3.5 sm:p-4">
            <dt className="text-zinc-600">총 수강가격</dt>
            <dd className="min-w-0 wrap-anywhere text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">{Number(order.total_price).toLocaleString('ko-KR')}원</dd>
          </div>
        </dl>
        <Link href="/orders" className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-center text-sm font-bold text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-600">
          주문내역 보기
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  )
}
