'use client'

import React, { useEffect } from 'react'
import { Course } from '@/types/course'
import { X, BookOpen, Clock, MapPin, Users, Award, DollarSign, Globe, Layers } from 'lucide-react'

interface CourseDetailModalProps {
  course: Course | null
  isOpen: boolean
  onClose: () => void
}

export function CourseDetailModal({ course, isOpen, onClose }: CourseDetailModalProps) {
  // ESC 키로 모달 닫기 및 스크롤 방지
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen || !course) return null

  // 이수구분부터 원어강의까지 순서대로 필드 구성
  const detailFields = [
    { label: '이수구분', value: course.이수구분, icon: <Layers className="w-4 h-4 text-zinc-500" /> },
    { label: '이수영역', value: course.이수영역 || '-', icon: <BookOpen className="w-4 h-4 text-zinc-500" /> },
    { label: '학수번호', value: course.학수번호, isMono: true },
    { label: '교과목명', value: course.교과목명, isHighlight: true },
    { label: '교과목명(영문)', value: course['교과목명(영문)'] || '-' },
    { label: '담당교수', value: course.담당교수 ? `${course.담당교수} 교수` : '미정' },
    { label: '강의실', value: course.강의실 || '강의실 미정', icon: <MapPin className="w-4 h-4 text-zinc-500" /> },
    { label: '시간표(교시)', value: course['시간표(교시)'] || '-', icon: <Clock className="w-4 h-4 text-zinc-500" /> },
    { label: '시간표(시간)', value: course['시간표(시간)'] || '-' },
    { label: '교시유형', value: course.교시유형 || '-' },
    {
      label: '수강가격',
      value: course.수강가격 ? `${Number(course.수강가격).toLocaleString()}원` : '0원',
      icon: <DollarSign className="w-4 h-4 text-emerald-600" />,
      isPrice: true,
    },
    { label: '단가', value: course.단가 ? `${Number(course.단가).toLocaleString()}원` : '-' },
    { label: '학점', value: `${course.학점}학점` },
    { label: '시수', value: course.시수 !== undefined ? `${course.시수}시간` : '-' },
    { label: '이론', value: course.이론 !== undefined ? `${course.이론}시간` : '-' },
    { label: '실습', value: course.실습 !== undefined ? `${course.실습}시간` : '-' },
    { label: '정원', value: `${course.정원}명`, icon: <Users className="w-4 h-4 text-zinc-500" /> },
    { label: '수업구분', value: course.수업구분 || '-' },
    { label: '수업유형', value: course.수업유형 || '-' },
    { label: '성적평가', value: course.성적평가 || '상대평가', icon: <Award className="w-4 h-4 text-zinc-500" /> },
    { label: '원어강의', value: course.원어강의 || 'N', icon: <Globe className="w-4 h-4 text-zinc-500" /> },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* 바깥 배경 클릭 시 닫기 */}
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col max-h-[90vh] z-10">
        {/* 모달 헤더 */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/70">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs px-2 py-0.5 rounded bg-zinc-200 text-zinc-700 font-medium">
                {course.이수구분}
              </span>
              {course.이수영역 && (
                <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                  {course.이수영역}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">{course.교과목명}</h2>
            {course['교과목명(영문)'] && (
              <p className="text-xs text-zinc-500">{course['교과목명(영문)']}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 모달 본문 - 필드 테이블 그리드 */}
        <div className="p-6 overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-zinc-300">
          {/* 가격 및 주요 요약 배너 */}
          <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200/80 flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-medium">수강가격</span>
              <div className="text-2xl font-bold text-zinc-900">
                {course.수강가격 ? `${Number(course.수강가격).toLocaleString()}원` : '0원'}
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-zinc-500 font-medium">학점 / 시수</span>
              <div className="text-base font-semibold text-zinc-800">
                {course.학점}학점 {course.시수 !== undefined && `(${course.시수}시수)`}
              </div>
            </div>
          </div>

          {/* 전체 상세 정보 그리드 (이수구분 ~ 원어강의) */}
          <div className="border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-100 text-xs">
            {detailFields.map((field) => (
              <div
                key={field.label}
                className="grid grid-cols-3 sm:grid-cols-4 py-2.5 px-4 items-center hover:bg-zinc-50/60 transition-colors"
              >
                <span className="text-zinc-500 font-medium flex items-center gap-1.5">
                  {field.icon}
                  {field.label}
                </span>
                <span
                  className={`col-span-2 sm:col-span-3 text-zinc-800 break-words ${
                    field.isMono ? 'font-mono' : ''
                  } ${field.isPrice ? 'font-bold text-emerald-700' : ''} ${
                    field.isHighlight ? 'font-semibold text-zinc-900' : ''
                  }`}
                >
                  {field.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 모달 푸터 */}
        <div className="px-6 py-3.5 border-t border-zinc-100 bg-zinc-50/70 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-lg transition-colors shadow-sm"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
