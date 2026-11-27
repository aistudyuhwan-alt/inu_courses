import { createAdminSupabaseClient } from '@/lib/admin-supabase'
import { hasAdminSession } from '@/lib/admin-session'
import { courseFields, coursePageSize, type CourseRow } from '@/app/admin/courses/fields'

type Client = ReturnType<typeof createAdminSupabaseClient>

function response(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

function parseId(raw: unknown) {
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !/^\d+$/.test(raw))) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function parseCourse(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null
  const course: Record<string, number | string | null> = {}
  const values = raw as Record<string, unknown>
  for (const field of courseFields) {
    const value = values[field.name]
    if (field.name === '순번') {
      const id = parseId(value)
      if (id == null) return null
      course[field.name] = id
    } else if (value == null || value === '') {
      course[field.name] = null
    } else if ('numeric' in field) {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null
      course[field.name] = value
    } else {
      if (typeof value !== 'string') return null
      course[field.name] = value.trim() || null
    }
  }
  return course
}

async function referenceCounts(client: Client, id: number) {
  const [cart, orders] = await Promise.all([
    client.from('cart_items').select('id', { count: 'exact', head: true }).eq('course_id', id),
    client.from('order_items').select('id', { count: 'exact', head: true }).eq('course_id', id),
  ])
  if (cart.error || orders.error || cart.count == null || orders.count == null) throw cart.error ?? orders.error ?? new Error('Missing reference counts')
  return { cart: cart.count, orders: orders.count }
}

async function cartCounts(client: Client, ids: number[]) {
  const counts: Record<number, number> = {}
  if (!ids.length) return counts
  let lastId: string | undefined
  while (true) {
    const query = client.from('cart_items').select('id,course_id').in('course_id', ids).order('id').limit(500)
    if (lastId) query.gt('id', lastId)
    const { data, error } = await query
    if (error) throw error
    if (!data.length) return counts
    for (const item of data) counts[item.course_id] = (counts[item.course_id] ?? 0) + 1
    lastId = data[data.length - 1].id
  }
}

export async function GET(request: Request) {
  if (!(await hasAdminSession())) return response({ message: '관리자 인증이 필요합니다.' }, 401)

  try {
    const params = new URL(request.url).searchParams
    const client = createAdminSupabaseClient()
    const referenceId = params.get('references')
    if (referenceId !== null) {
      const id = parseId(referenceId)
      if (id == null) return response({ message: '교과목 순번을 확인해 주세요.' }, 400)
      return response(await referenceCounts(client, id))
    }

    const page = Math.min(parseId(params.get('page')) ?? 1, 100_000)
    const start = (page - 1) * coursePageSize
    const byArea = params.get('sort') === 'area'
    const ascending = params.get('direction') !== 'desc'
    const keyword = params.get('q')?.trim().slice(0, 100)
    const query = client.from('courses').select('*', { count: 'exact' })
      .order(byArea ? '이수영역' : '이수구분', { ascending, nullsFirst: false })
      .order(byArea ? '이수구분' : '이수영역', { ascending, nullsFirst: false })
      .order('순번')
      .range(start, start + coursePageSize - 1)
    if (keyword) {
      const literal = JSON.stringify(keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      query.or(`교과목명.imatch.${literal},담당교수.imatch.${literal}`)
    }
    const { data, count, status, error } = await query.overrideTypes<CourseRow[], { merge: false }>()
    if (status === 416 && page > 1) return response({ courses: [], total: count ?? 0, cartCounts: {} })
    if (error || count == null) throw error ?? new Error('Missing course count')
    return response({ courses: data, total: count, cartCounts: await cartCounts(client, data.map((course) => course.순번)) })
  } catch (error) {
    console.error('Admin course lookup failed:', error)
    return response({ message: '교과목 목록을 불러오지 못했습니다.' }, 502)
  }
}

async function mutate(request: Request, method: 'POST' | 'PATCH' | 'DELETE') {
  if (!(await hasAdminSession())) return response({ message: '관리자 인증이 필요합니다.' }, 401)
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') {
    return response({ message: '요청 본문을 JSON으로 보내 주세요.' }, 415)
  }

  const body = await request.json().catch(() => null)
  const id = parseId(body?.id)
  if (method !== 'POST' && id == null) return response({ message: '교과목 순번을 확인해 주세요.' }, 400)

  try {
    const client = createAdminSupabaseClient()
    if (method === 'DELETE') {
      if (id == null) return response({ message: '교과목 순번을 확인해 주세요.' }, 400)
      const confirmed = body?.references
      if (!Number.isSafeInteger(confirmed?.cart) || confirmed.cart < 0 ||
          !Number.isSafeInteger(confirmed?.orders) || confirmed.orders < 0) {
        return response({ message: '삭제할 교과목의 참조 현황을 먼저 확인해 주세요.' }, 400)
      }
      const references = await referenceCounts(client, id)
      if (references.cart > confirmed.cart || references.orders > confirmed.orders) {
        return response({ message: '참조 현황이 바뀌었습니다. 삭제 내용을 다시 확인해 주세요.', references }, 409)
      }
      const { data, error } = await client.from('courses').delete().eq('순번', id)
        .select('순번').maybeSingle().overrideTypes<Pick<CourseRow, '순번'> | null, { merge: false }>()
      if (error) throw error
      return data ? response({ id: data.순번 }) : response({ message: '교과목을 찾을 수 없습니다.' }, 404)
    }

    const course = parseCourse(body?.course)
    if (!course) return response({ message: '순번은 양의 정수, 숫자 항목은 0 이상의 정수로 입력해 주세요.' }, 400)
    const query = method === 'POST' ? client.from('courses').insert(course) : client.from('courses').update(course).eq('순번', id!)
    const { data, error } = await query.select('순번').maybeSingle().overrideTypes<Pick<CourseRow, '순번'> | null, { merge: false }>()
    if (error) throw error
    return data ? response({ id: data.순번 }, method === 'POST' ? 201 : 200) : response({ message: '교과목을 찾을 수 없습니다.' }, 404)
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === '23505') return response({ message: '이미 사용 중인 교과목 순번입니다.' }, 409)
    if (code === '23503') return response({ message: '장바구니 또는 주문에서 참조 중인 교과목이라 이 변경을 적용할 수 없습니다.' }, 409)
    console.error('Admin course mutation failed:', error)
    return response({ message: '교과목 변경을 저장하지 못했습니다.' }, 502)
  }
}

export const POST = (request: Request) => mutate(request, 'POST')
export const PATCH = (request: Request) => mutate(request, 'PATCH')
export const DELETE = (request: Request) => mutate(request, 'DELETE')
