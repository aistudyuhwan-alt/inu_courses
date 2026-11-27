'use client'

import React, { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { loadTossPayments } from '@tosspayments/tosspayments-sdk'
import { UserProfilePopover } from '@/components/UserProfilePopover'
import { CourseDetailModal } from '@/components/CourseDetailModal'
import { Course } from '@/types/course'
import {
  ShoppingCart,
  Trash2,
  ArrowLeft,
  DollarSign,
  GraduationCap,
  Inbox,
  LogIn,
  Loader2,
  CheckCircle2,
} from 'lucide-react'

export default function CartPage() {
  const router = useRouter()
  const {
    cartItems,
    cartCount,
    totalCredits,
    totalPrice,
    removeFromCart,
    openLoginModal,
  } = useCart()
  const { user, isLoading: isAuthLoading } = useAuth()
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [payer, setPayer] = useState({ name: '', email: '' })
  const [payerErrors, setPayerErrors] = useState<{ name?: string; email?: string }>({})
  const payerDialog = useRef<HTMLDialogElement>(null)
  const checkoutInProgress = useRef(false)
  const checkoutCourses = cartItems.flatMap(({ course }) => course ? [course] : [])

  const openPayerDialog = () => {
    const google = user?.app_metadata.provider === 'google'
    const name = user?.user_metadata.full_name || user?.user_metadata.name
    setPayer({
      name: google && typeof name === 'string' ? name : '',
      email: google ? user?.email ?? '' : '',
    })
    setPayerErrors({})
    setCheckoutError('')
    payerDialog.current?.showModal()
  }

  const confirmPayer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (checkoutInProgress.current) return
    const name = payer.name.trim()
    const email = payer.email.trim()
    const emailField = event.currentTarget.elements.namedItem('payer-email') as HTMLInputElement
    const errors: typeof payerErrors = {}
    if (!name) errors.name = '이름을 입력해 주세요.'
    if (!email) errors.email = '이메일을 입력해 주세요.'
    else if (emailField.validity.typeMismatch) errors.email = '올바른 이메일 주소를 입력해 주세요.'

    setPayerErrors(errors)
    if (errors.name || errors.email) {
      const firstInvalid = event.currentTarget.elements.namedItem(errors.name ? 'payer-name' : 'payer-email')
      if (firstInvalid instanceof HTMLInputElement) firstInvalid.focus()
      return
    }

    const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY
    if (!user || !checkoutCourses.length || !Number.isSafeInteger(totalPrice) || totalPrice <= 0) {
      setCheckoutError('로그인 상태와 장바구니 결제 금액을 확인해 주세요.')
      return
    }
    if (!clientKey) {
      setCheckoutError('토스페이먼츠 클라이언트 키가 설정되지 않았습니다.')
      return
    }

    checkoutInProgress.current = true
    setIsSubmitting(true)
    setCheckoutError('')
    try {
      const orderId = 'INU-' + Date.now()
      const response = await fetch('/api/payment/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, amount: totalPrice }),
      })
      if (!response.ok) {
        const failure = await response.json().catch(() => null)
        setCheckoutError(failure?.message ?? '결제를 준비하지 못했습니다.')
        return
      }

      const toss = await loadTossPayments(clientKey)
      const payment = toss.payment({ customerKey: user.id })
      payerDialog.current?.close()
      await payment.requestPayment({
        method: 'CARD',
        orderId,
        orderName: '인천대학교 기초교육원 교양 교과목 결제',
        amount: { value: totalPrice, currency: 'KRW' },
        customerName: name,
        customerEmail: email,
        successUrl: window.location.origin + '/payment/success',
        failUrl: window.location.origin + '/payment/fail',
      })
    } catch {
      setCheckoutError('결제창을 열지 못했습니다. 다시 시도해 주세요.')
      if (payerDialog.current && !payerDialog.current.open) payerDialog.current.showModal()
    } finally {
      checkoutInProgress.current = false
      setIsSubmitting(false)
    }
  }

  // 과목 클릭 시 상세 모달 오픈
  const handleOpenDetail = (course?: Course) => {
    if (course) {
      setSelectedCourse(course)
      setIsDetailOpen(true)
    }
  }

  // 주문내역 클릭 핸들러
  const handleOrdersClick = (e: React.MouseEvent) => {
    e.preventDefault()
    if (!user) {
      openLoginModal()
    } else {
      router.push('/orders')
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#f4f4f5] p-3 sm:p-6 text-zinc-900 font-sans flex flex-col">
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col">
        {/* 상단 네비게이션 헤더 */}
        <header className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm px-4 sm:px-6 py-4 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-xl text-zinc-500 hover:text-black hover:bg-zinc-100 transition-colors flex items-center gap-1.5 text-xs font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>메인으로</span>
            </Link>
            <div className="h-4 w-px bg-zinc-200" />
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <h1 className="text-base font-bold text-zinc-900 tracking-tight">수강 장바구니</h1>
              {cartCount > 0 && (
                <span className="text-xs bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full">
                  {cartCount}
                </span>
              )}
            </div>
          </div>

          {/* 오른쪽: 주문내역 / 로그인 프로필 / 로그인 버튼 */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* 주문내역 링크 */}
            <button
              type="button"
              onClick={handleOrdersClick}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 hover:text-black px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer border border-transparent hover:border-zinc-200 group"
            >
              주문내역
            </button>

            <div className="w-px h-3.5 bg-zinc-200" />

            {isAuthLoading ? (
              <div className="w-8 h-8 rounded-full bg-zinc-100 animate-pulse" />
            ) : user ? (
              <UserProfilePopover />
            ) : (
              <button
                type="button"
                onClick={openLoginModal}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-black px-3 py-1.5 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-zinc-500" />
                <span>로그인</span>
              </button>
            )}
          </div>
        </header>

        {/* 장바구니 본체 영역 */}
        {!user ? (
          <div className="flex-1 bg-white rounded-2xl border border-zinc-200/80 p-12 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-zinc-100 flex items-center justify-center text-zinc-400 mb-3">
              <LogIn className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-zinc-900">로그인이 필요합니다</h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm leading-relaxed">
              장바구니에 담긴 교과목을 확인하고 관리하려면 먼저 Google 계정으로 로그인해 주세요.
            </p>
            <button
              type="button"
              onClick={openLoginModal}
              className="mt-5 px-5 py-2.5 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-xl transition-colors shadow-sm cursor-pointer"
            >
              로그인하기
            </button>
          </div>
        ) : checkoutCourses.length === 0 ? (
          <div className="flex-1 bg-white rounded-2xl border border-zinc-200/80 p-12 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-zinc-100 flex items-center justify-center text-zinc-400 mb-3">
              <Inbox className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-zinc-900">장바구니가 비어 있습니다</h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm leading-relaxed">
              관심 있는 교과목 카드의 &apos;+ 장바구니 담기&apos; 버튼을 눌러 과목을 추가해 보세요.
            </p>
            <Link
              href="/"
              className="mt-5 px-5 py-2.5 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-xl transition-colors shadow-sm inline-flex items-center gap-1.5"
            >
              <span>교과목 둘러보기</span>
            </Link>
            <button type="button" disabled className="mt-2 rounded-xl bg-zinc-100 px-5 py-2.5 text-xs font-bold text-zinc-500 cursor-not-allowed">
              수강 신청하기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* 좌측 2열: 장바구니 담긴 교과목 리스트 */}
            <div className="lg:col-span-2 space-y-3">
              {cartItems.map((item) => {
                const course = item.course
                if (!course) return null

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-4 hover:border-zinc-300 transition-all group"
                  >
                    {/* 교과목명 + 교수명 클릭 시 상세 모달 오픈 */}
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(course)}
                      className="text-left flex-1 min-w-0 cursor-pointer group-hover:opacity-95"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                          {course.이수영역 || course.이수구분}
                        </span>
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
                          {course.학점}학점
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {course.학수번호}
                        </span>
                      </div>

                      {/* 교과목명 & 교수명 함께 표시 */}
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-base font-bold text-zinc-900 tracking-tight group-hover:text-blue-600 transition-colors truncate">
                          {course.교과목명}
                        </h3>
                        <span className="text-xs font-semibold text-zinc-600 whitespace-nowrap">
                          {course.담당교수 ? `${course.담당교수} 교수` : '담당교수 미정'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-500">
                        <span className="truncate max-w-[200px]">
                          {course['시간표(시간)'] || course['시간표(교시)'] || '시간표 미정'}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-zinc-800">
                          {course.수강가격 ? `${Number(course.수강가격).toLocaleString()}원` : '0원'}
                        </span>
                      </div>
                    </button>

                    {/* 오른쪽 액션: 삭제 버튼 */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => removeFromCart(Number(course.순번))}
                        title="장바구니에서 삭제"
                        className="p-2 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* 우측 1열: 요약 패널 */}
            <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm p-6 space-y-4 sticky top-6">
              <h2 className="text-base font-bold text-zinc-900 tracking-tight border-b border-zinc-100 pb-3 flex items-center justify-between">
                <span>신청 요약</span>
                <span className="text-xs font-normal text-zinc-500">{checkoutCourses.length}개 과목</span>
              </h2>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="flex items-center gap-1.5 text-zinc-500 text-xs">
                    <GraduationCap className="w-4 h-4 text-zinc-400" />
                    총 신청 학점
                  </span>
                  <span className="font-bold text-zinc-900 text-base">{totalCredits} 학점</span>
                </div>

                <div className="flex items-center justify-between text-zinc-600">
                  <span className="flex items-center gap-1.5 text-zinc-500 text-xs">
                    <DollarSign className="w-4 h-4 text-zinc-400" />
                    총 수강가격
                  </span>
                  <span className="font-bold text-blue-600 text-lg">
                    {totalPrice.toLocaleString()} 원
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  disabled={isSubmitting || checkoutCourses.length === 0}
                  onClick={openPayerDialog}
                  className="w-full py-3.5 bg-zinc-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-sm active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>수강 신청 처리 중...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>수강 신청하기</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-zinc-400 text-center mt-2">
                  과목명을 클릭하면 상세 시간표 및 강의실을 확인하실 수 있습니다.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <dialog
        ref={payerDialog}
        aria-labelledby="payer-title"
        onCancel={(event) => { if (checkoutInProgress.current) event.preventDefault() }}
        className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-3xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-md"
      >
        <form noValidate onSubmit={confirmPayer}>
          <header className="border-b border-zinc-100 px-5 py-4 sm:px-6">
            <h2 id="payer-title" className="text-xl font-bold tracking-tight">결제자 정보 입력</h2>
          </header>
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <div>
              <label htmlFor="payer-name" className="mb-1.5 block text-sm font-semibold">이름</label>
              <input
                id="payer-name"
                name="payer-name"
                type="text"
                autoComplete="name"
                required
                value={payer.name}
                aria-invalid={Boolean(payerErrors.name)}
                aria-describedby={payerErrors.name ? 'payer-name-error' : undefined}
                onChange={(event) => {
                  setPayer({ ...payer, name: event.target.value })
                  setPayerErrors((errors) => ({ ...errors, name: undefined }))
                }}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-base outline-none transition-colors focus:border-zinc-500 focus:bg-white aria-invalid:border-rose-500"
              />
              {payerErrors.name && <p id="payer-name-error" role="alert" className="mt-1.5 text-sm text-rose-700">{payerErrors.name}</p>}
            </div>
            <div>
              <label htmlFor="payer-email" className="mb-1.5 block text-sm font-semibold">이메일</label>
              <input
                id="payer-email"
                name="payer-email"
                type="email"
                autoComplete="email"
                required
                value={payer.email}
                aria-invalid={Boolean(payerErrors.email)}
                aria-describedby={payerErrors.email ? 'payer-email-error' : undefined}
                onChange={(event) => {
                  setPayer({ ...payer, email: event.target.value })
                  setPayerErrors((errors) => ({ ...errors, email: undefined }))
                }}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-base outline-none transition-colors focus:border-zinc-500 focus:bg-white aria-invalid:border-rose-500"
              />
              {payerErrors.email && <p id="payer-email-error" role="alert" className="mt-1.5 text-sm text-rose-700">{payerErrors.email}</p>}
            </div>
            {checkoutError && <p role="alert" className="text-sm text-rose-700">{checkoutError}</p>}
          </div>
          <footer className="flex justify-end gap-2 border-t border-zinc-100 bg-zinc-50/70 px-5 py-4 sm:px-6">
            <button type="button" disabled={isSubmitting} onClick={() => payerDialog.current?.close()} className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-zinc-100">취소</button>
            <button type="submit" disabled={isSubmitting} className="rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-black disabled:opacity-50">{isSubmitting ? '결제 준비 중…' : '결제하기'}</button>
          </footer>
        </form>
      </dialog>


      {/* 교과목 상세 모달 */}
      <CourseDetailModal
        course={selectedCourse}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
      />
    </div>
  )
}
