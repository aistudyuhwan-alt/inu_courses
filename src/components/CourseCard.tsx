'use client'

import React, { useState } from 'react'
import { Course } from '@/types/course'
import { CourseDetailModal } from '@/components/CourseDetailModal'
import { CreditBadge } from '@/components/CreditBadge'
import { useCart } from '@/contexts/CartContext'
import { useOrder } from '@/contexts/OrderContext'
import { useAuth } from '@/contexts/AuthContext'
import { ArrowUpRight, Plus, Check, Clock, Users, Award, Tag, Loader2 } from 'lucide-react'

interface CourseCardProps {
  course: Course
}

export function CourseCard({ course }: CourseCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isLoadingAction, setIsLoadingAction] = useState(false)
  const { addToCart, removeFromCart, isInCart, isLoading } = useCart()
  const { isOrdered, overviewLoading } = useOrder()
  const { user } = useAuth()

  const courseId = Number(course.순번)
  const enrolled = Boolean(user && isOrdered(courseId))
  const inCart = Boolean(user && isInCart(courseId))
  const checkingAvailability = Boolean(user && !inCart && (overviewLoading || isLoading))
  const buttonStyle = enrolled
    ? 'bg-emerald-700 text-white'
    : inCart
      ? 'bg-blue-600 text-white hover:bg-blue-700'
      : 'bg-zinc-900 text-white hover:bg-black'

  // 시간표 정보 정리: 시간 또는 교시
  const scheduleTime =
    course['시간표(시간)']?.trim() || course['시간표(교시)']?.trim() || '시간표 미정'

  // 수강가격 포맷팅
  const formattedPrice = course.수강가격
    ? `${Number(course.수강가격).toLocaleString()}원`
    : '0원'

  // 버튼 클릭 핸들러 (담기 / 담기 취소 토글)
  const handleToggleCart = async () => {
    if (enrolled || checkingAvailability || isLoadingAction) return
    try {
      setIsLoadingAction(true)
      if (inCart) {
        // 이미 담긴 교과목이면 제거
        await removeFromCart(courseId)
      } else {
        // 아직 담기 전이면 추가
        await addToCart(course)
      }
    } finally {
      setIsLoadingAction(false)
    }
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden group">
        {/* Upper Area */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col">
          {/* Header: Area badge & Details button */}
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                {course.이수영역 || course.이수구분}
              </span>
              <CreditBadge credits={course.학점} />
            </div>

            {/* 자세히 버튼 -> 클릭 시 상세 팝업 오픈 */}
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-0.5 text-xs text-zinc-500 hover:text-black font-medium transition-colors p-1 -mr-1 -mt-1 rounded hover:bg-zinc-100 cursor-pointer"
            >
              <span>자세히</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Big Subject Title */}
          <div className="mb-2">
            <h3
              className="text-lg font-bold text-zinc-900 tracking-tight leading-snug line-clamp-1 group-hover:text-black"
              title={course.교과목명}
            >
              {course.교과목명}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1.5">
              <span className="font-medium text-zinc-700">{course.담당교수 || '담당교수 미정'} 교수</span>
              <span className="text-zinc-300">•</span>
              <span className="font-mono text-[11px] text-zinc-400">{course.학수번호}</span>
            </p>
          </div>

          {/* 수강가격 표시 영역 */}
          <div className="flex items-baseline justify-between mb-3 py-1 px-2.5 rounded-lg bg-zinc-50 border border-zinc-100">
            <span className="text-[11px] text-zinc-500 font-medium flex items-center gap-1">
              <Tag className="w-3 h-3 text-zinc-400" />
              수강가격
            </span>
            <span className="text-sm font-bold text-zinc-900 tracking-tight">
              {formattedPrice}
            </span>
          </div>

          {/* Specs Box (시간표, 정원, 성적평가) */}
          <div className="bg-[#f9fafb] border border-zinc-100 rounded-lg p-3 space-y-1.5 text-xs mt-auto">
            <div className="flex items-center justify-between text-zinc-600">
              <span className="text-zinc-500 flex items-center gap-1">
                <Clock className="w-3 h-3 text-zinc-400" />
                시간표
              </span>
              <span
                className="font-medium text-zinc-800 text-right truncate max-w-[140px]"
                title={scheduleTime}
              >
                {scheduleTime}
              </span>
            </div>

            <div className="flex items-center justify-between text-zinc-600">
              <span className="text-zinc-500 flex items-center gap-1">
                <Users className="w-3 h-3 text-zinc-400" />
                정원
              </span>
              <span className="font-medium text-zinc-800">{course.정원}명</span>
            </div>

            <div className="flex items-center justify-between text-zinc-600 pt-1 border-t border-zinc-200/60">
              <span className="text-zinc-500 flex items-center gap-1">
                <Award className="w-3 h-3 text-zinc-400" />
                성적평가
              </span>
              <span className="font-semibold text-zinc-900">{course.성적평가 || '상대평가'}</span>
            </div>
          </div>
        </div>

        <div className="p-3 pt-0 bg-white">
          <button
            type="button"
            disabled={enrolled || isLoadingAction || checkingAvailability}
            onClick={handleToggleCart}
            title={enrolled ? '수강 신청 완료' : inCart ? '클릭 시 장바구니에서 제거됩니다' : '장바구니에 담기'}
            className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold shadow-sm transition-colors disabled:cursor-default ${buttonStyle}`}
          >
            {isLoadingAction ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : enrolled || inCart ? (
              <>
                <Check aria-hidden="true" className="size-3.5 stroke-[2.5]" />
                <span>{enrolled ? '수강 신청 완료' : '담기 완료'}</span>
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="size-3.5 stroke-[2.5]" />
                <span>장바구니 담기</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 자세히 팝업 모달 */}
      <CourseDetailModal
        course={course}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  )
}
