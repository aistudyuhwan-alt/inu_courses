import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { OrderHistory } from './OrderHistory'
import { OrderHistorySkeleton } from './OrderHistorySkeleton'
import { orderPeriods, orderSearchFields, orderStatuses, type OrderFilters } from './order-filters'

type Params = Record<string, string | string[] | undefined>

export default function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<OrderHistorySkeleton fullPage />}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  )
}

function parseFilters(params: Params): OrderFilters {
  const page = Number(params.page)
  return {
    status: orderStatuses.find(({ value }) => value === params.status)?.value ?? 'all',
    period: orderPeriods.find(({ value }) => value === params.period)?.value ?? '0',
    field: orderSearchFields.find(({ value }) => value === params.field)?.value ?? 'course_name',
    q: typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '',
    page: typeof params.page === 'string' && Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000_000) : 1,
  }
}

async function OrdersContent({ searchParams }: { searchParams: Promise<Params> }) {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  return <OrderHistory filters={parseFilters(await searchParams)} />
}
