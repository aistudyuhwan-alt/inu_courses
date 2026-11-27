'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { AdminConfirmation } from '../AdminConfirmation'
import { courseFields, coursePageSize, type CourseReferences, type CourseRow } from './fields'

type ListResult = { courses: CourseRow[]; total: number; cartCounts: Record<number, number> }
type Editor = { course: CourseRow | null }
type Deletion = { course: CourseRow; references?: CourseReferences }
const api = '/api/admin/courses'
const number = new Intl.NumberFormat('ko-KR')
const secondary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50'
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-indigo-800 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'
const fieldStyle = 'min-h-10 min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-slate-500'
const dialogStyle = 'm-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl backdrop:bg-black/55'

export default function AdminCoursesPage() {
  const [filters, setFilters] = useState({ q: '', sort: 'division', direction: 'asc', page: 1 })
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<ListResult>()
  const [listError, setListError] = useState('')
  const [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<Editor>()
  const [deletion, setDeletion] = useState<Deletion>()
  const [modalError, setModalError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingCourse, setPendingCourse] = useState<{ method: 'POST' | 'PATCH'; payload: { id?: number; course: Record<string, string | number | null> } }>()
  const editDialog = useRef<HTMLDialogElement>(null)
  const confirmDialog = useRef<HTMLDialogElement>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const referenceRequest = useRef<AbortController>(null)
  const sending = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ ...filters, page: String(filters.page) })
    fetch(`${api}?${params}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (reply) => {
        const data = await reply.json()
        if (!reply.ok) throw new Error(data.message)
        if (controller.signal.aborted) return
        const last = Math.max(1, Math.ceil(data.total / coursePageSize))
        if (filters.page > last) {
          setFilters((current) => ({ ...current, page: last }))
          return
        }
        setResult(data)
        setLoading(false)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setListError(error instanceof Error ? error.message : '교과목 목록을 불러오지 못했습니다.')
        setLoading(false)
      })
    return () => controller.abort()
  }, [filters, revision])

  function selectFilters(patch: Partial<typeof filters>) {
    setListError('')
    setLoading(true)
    setFilters((current) => ({ ...current, ...patch }))
  }

  function refresh() {
    setListError('')
    setLoading(true)
    setRevision((current) => current + 1)
  }

  function openEditor(course: CourseRow | null) {
    setModalError('')
    setEditor({ course })
    editDialog.current?.showModal()
  }

  async function openDeletion(course: CourseRow) {
    referenceRequest.current?.abort()
    const controller = new AbortController()
    referenceRequest.current = controller
    setModalError('')
    setDeletion({ course })
    deleteDialog.current?.showModal()
    try {
      const reply = await fetch(`${api}?references=${course.순번}`, { signal: controller.signal, cache: 'no-store' })
      const data = await reply.json()
      if (!reply.ok) throw new Error(data.message)
      if (!controller.signal.aborted) setDeletion({ course, references: data })
    } catch {
      if (!controller.signal.aborted) setModalError('참조 현황을 확인할 수 없습니다. 모달을 닫고 다시 시도해 주세요.')
    }
  }

  async function mutate(method: 'POST' | 'PATCH' | 'DELETE', payload: object, dialog: HTMLDialogElement | null) {
    if (sending.current) return
    sending.current = true
    setSaving(true)
    setModalError('')
    try {
      const reply = await fetch(api, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await reply.json()
      if (!reply.ok) {
        if (method === 'DELETE' && data.references) setDeletion((current) => current && { ...current, references: data.references })
        throw new Error(data.message ?? '변경을 저장하지 못했습니다.')
      }
      if (method !== 'DELETE') confirmDialog.current?.close()
      dialog?.close()
      refresh()
      toast.success(method === 'DELETE' ? '교과목을 삭제했습니다.' : '교과목을 저장했습니다.')
    } catch (error) {
      setModalError(error instanceof Error ? error.message : '변경을 저장하지 못했습니다.')
    } finally {
      sending.current = false
      setSaving(false)
    }
  }

  function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor) return
    const data = new FormData(event.currentTarget)
    const course = Object.fromEntries(courseFields.map((field) => {
      const value = String(data.get(field.name) ?? '').trim()
      return [field.name, value ? ('numeric' in field ? Number(value) : value) : null]
    }))
    setModalError('')
    setPendingCourse({ method: editor.course ? 'PATCH' : 'POST', payload: { id: editor.course?.순번, course } })
    confirmDialog.current?.showModal()
  }

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / coursePageSize))
  const firstPage = Math.max(1, Math.min(filters.page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900">
        <ArrowLeft aria-hidden="true" className="size-4" /> 대시보드
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">교과목 관리</h2>
        <button type="button" className={primary} onClick={() => openEditor(null)}>
          <Plus aria-hidden="true" className="size-4" /> 교과목 추가
        </button>
      </header>

      <form onSubmit={(event) => {
        event.preventDefault()
        selectFilters({ q: String(new FormData(event.currentTarget).get('q') ?? '').trim(), page: 1 })
      }} className="flex flex-wrap gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
        <input name="q" type="search" aria-label="교과목명 또는 교수명" placeholder="교과목명 또는 교수명" maxLength={100} className={`${fieldStyle} grow`} />
        <button type="submit" className={primary}><Search aria-hidden="true" className="size-4" /> 검색</button>
        <select aria-label="정렬 기준" className={fieldStyle} value={filters.sort} onChange={(event) => selectFilters({ sort: event.target.value, page: 1 })}>
          <option value="division">이수구분</option><option value="area">이수영역</option>
        </select>
        <select aria-label="정렬 방향" className={fieldStyle} value={filters.direction} onChange={(event) => selectFilters({ direction: event.target.value, page: 1 })}>
          <option value="asc">오름차순</option><option value="desc">내림차순</option>
        </select>
      </form>

      <section aria-label="교과목 목록" aria-busy={loading} className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {loading ? <p role="status" className="p-8 text-center text-sm text-zinc-600">교과목을 불러오는 중입니다…</p>
          : listError ? <div className="space-y-3 p-8 text-center text-sm"><p role="alert">{listError}</p><button type="button" onClick={refresh} className={secondary}>다시 시도</button></div>
          : !result?.courses.length ? <p className="p-8 text-center text-sm text-zinc-600">해당하는 교과목이 없습니다.</p>
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[870px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-600">
                <tr>{['교과목명', '담당교수', '이수구분', '이수영역', '학점', '수강가격', '정원', '수강인원', '관리'].map((label) => (
                  <th key={label} scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">{label}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {result.courses.map((course) => (
                  <tr key={course.순번} className="hover:bg-zinc-50/70">
                    <th scope="row" className="min-w-36 px-3 py-3 font-semibold">{course.교과목명 || '—'}</th>
                    <td className="px-3 py-3">{course.담당교수 || '—'}</td>
                    <td className="px-3 py-3">{course.이수구분 || '—'}</td>
                    <td className="px-3 py-3">{course.이수영역 || '—'}</td>
                    <td className="px-3 py-3">{course.학점 ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{course.수강가격 == null ? '—' : `${number.format(course.수강가격)}원`}</td>
                    <td className="px-3 py-3">{course.정원 ?? '—'}</td>
                    <td className="px-3 py-3 tabular-nums">{result.cartCounts[course.순번] ?? 0}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="flex gap-1.5">
                        <button type="button" className={secondary} onClick={() => openEditor(course)}>수정</button>
                        <button type="button" className={`${secondary} text-rose-700 hover:bg-rose-50`} onClick={() => void openDeletion(course)}>삭제</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </section>

      {!loading && !listError && Boolean(result?.total) && (
        <nav aria-label="교과목 페이지" className="flex flex-wrap items-center justify-center gap-1.5">
          <button type="button" className={secondary} disabled={filters.page <= 1} onClick={() => selectFilters({ page: filters.page - 1 })}><ChevronLeft aria-hidden="true" className="size-4" /> 이전</button>
          {pages.map((page) => <button type="button" key={page} aria-current={page === filters.page ? 'page' : undefined} className={page === filters.page ? primary : secondary} onClick={() => selectFilters({ page })}>{page}</button>)}
          <button type="button" className={secondary} disabled={filters.page >= totalPages} onClick={() => selectFilters({ page: filters.page + 1 })}>다음 <ChevronRight aria-hidden="true" className="size-4" /></button>
        </nav>
      )}

      <dialog ref={editDialog} aria-labelledby="course-editor-title" className={`${dialogStyle} max-w-2xl`}
        onCancel={(event) => { if (sending.current) event.preventDefault() }} onClose={() => setEditor(undefined)}>
        {editor && <form key={editor.course?.순번 ?? 'new'} onSubmit={saveCourse} className="flex max-h-[calc(100dvh_-_2rem)] flex-col">
          <header className="border-b border-zinc-100 p-5"><h3 id="course-editor-title" className="text-xl font-bold">{editor.course ? '교과목 수정' : '교과목 추가'}</h3></header>
          <div className="grid min-h-0 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
            {courseFields.map((field) => (
              <label key={field.name} className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-zinc-700">
                {field.name}
                <input name={field.name} type={'numeric' in field ? 'number' : 'text'} min={field.name === '순번' ? 1 : 0} step={1}
                  required={field.name === '순번'} defaultValue={editor.course?.[field.name] ?? ''} className={fieldStyle} />
              </label>
            ))}
          </div>
          <footer className="space-y-2 border-t border-zinc-100 p-4">
            {modalError && <p role="alert" className="text-sm text-rose-700">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={secondary} disabled={saving} onClick={() => editDialog.current?.close()}>취소</button>
              <button type="submit" className={primary} disabled={saving}>저장</button>
            </div>
          </footer>
        </form>}
      </dialog>

      <AdminConfirmation dialogRef={confirmDialog} title={pendingCourse?.method === 'PATCH' ? '교과목을 수정하시겠습니까?' : '교과목을 추가하시겠습니까?'}
        busy={saving} error={modalError} onClose={() => { setPendingCourse(undefined); setModalError('') }}
        onConfirm={() => { if (pendingCourse) void mutate(pendingCourse.method, pendingCourse.payload, editDialog.current) }}>
        {pendingCourse?.payload.course.교과목명 || (pendingCourse && `교과목 순번 ${pendingCourse.payload.course.순번}`)}
      </AdminConfirmation>

      <dialog ref={deleteDialog} aria-labelledby="course-delete-title" className={`${dialogStyle} max-w-md`}
        onCancel={(event) => { if (sending.current) event.preventDefault() }}
        onClose={() => { referenceRequest.current?.abort(); setDeletion(undefined) }}>
        {deletion && <div className="max-h-[calc(100dvh_-_2rem)] space-y-4 overflow-y-auto p-5">
          <h3 id="course-delete-title" className="text-xl font-bold">교과목을 삭제하시겠습니까?</h3>
          <p className="wrap-anywhere text-sm text-zinc-700">{deletion.course.교과목명 || `교과목 순번 ${deletion.course.순번}`}</p>
          {!deletion.references && !modalError && <p role="status" className="text-sm text-zinc-600">장바구니 및 주문 참조를 확인하는 중입니다…</p>}
          {deletion.references && (deletion.references.cart > 0 || deletion.references.orders > 0) && (
            <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              장바구니 {deletion.references.cart}건과 주문 항목 {deletion.references.orders}건이 이 교과목을 참조합니다. 삭제하면 장바구니 항목도 제거되며 주문 당시 기록은 보존됩니다.
            </p>
          )}
          {modalError && <p role="alert" className="text-sm text-rose-700">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={secondary} disabled={saving} onClick={() => deleteDialog.current?.close()}>취소</button>
            <button type="button" className={`${primary} bg-rose-700 hover:bg-rose-800`} disabled={saving || !deletion.references}
              onClick={() => void mutate('DELETE', { id: deletion.course.순번, references: deletion.references }, deleteDialog.current)}>
              {saving ? '삭제 중…' : '삭제'}
            </button>
          </div>
        </div>}
      </dialog>
    </main>
  )
}
