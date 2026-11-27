'use client'

import React, { useState, useMemo } from 'react'
import { Course } from '@/types/course'
import { CourseSidebar } from '@/components/CourseSidebar'
import { CourseSearchBar, SearchFilter } from '@/components/CourseSearchBar'
import { CourseCard } from '@/components/CourseCard'
import { LoginModal } from '@/components/LoginModal'
import { useCart } from '@/contexts/CartContext'
import { BookOpen, Sparkles, GraduationCap, SearchCheck, Inbox } from 'lucide-react'

interface CourseMainClientProps {
  initialAllCourses: Course[]
  initialBasicCourses: Course[]
  initialCoreCourses: Course[]
  initialDeepCourses: Course[]
}

export function CourseMainClient({
  initialAllCourses,
  initialBasicCourses,
  initialCoreCourses,
  initialDeepCourses,
}: CourseMainClientProps) {
  // 사이드바 선택 상태
  const [selectedDivision, setSelectedDivision] = useState('심화교양')
  const [selectedArea, setSelectedArea] = useState('과학기술')

  // 전역 장바구니/로그인 모달 상태
  const { isLoginModalOpen, openLoginModal, closeLoginModal } = useCart()

  // 검색 필터 상태
  const [filter, setFilter] = useState<SearchFilter | null>(null)

  // 검색 여부 판단
  const isFiltered = useMemo(() => {
    if (!filter) return false
    return !!(filter.keyword || filter.division || filter.area)
  }, [filter])

  // 필터링된 결과 계산
  const filteredCourses = useMemo(() => {
    if (!isFiltered || !filter) return []

    return initialAllCourses.filter((course) => {
      // 1. 이수구분 조건
      if (filter.division && course.이수구분 !== filter.division) {
        return false
      }

      // 2. 이수영역 조건
      if (filter.area && course.이수영역 !== filter.area) {
        return false
      }

      // 3. 검색어(교과목명 또는 담당교수) 부분 일치 조건
      if (filter.keyword) {
        const lowerKeyword = filter.keyword.toLowerCase()
        if (filter.targetField === '교과목명') {
          const courseName = (course.교과목명 || '').toLowerCase()
          const courseEnName = (course['교과목명(영문)'] || '').toLowerCase()
          if (!courseName.includes(lowerKeyword) && !courseEnName.includes(lowerKeyword)) {
            return false
          }
        } else if (filter.targetField === '담당교수') {
          const profName = (course.담당교수 || '').toLowerCase()
          if (!profName.includes(lowerKeyword)) {
            return false
          }
        }
      }

      return true
    })
  }, [initialAllCourses, filter, isFiltered])

  // 사이드바 카테고리 클릭 시 해당 카테고리로 즉시 검색 결과 표시
  const handleSidebarSelect = (division: string, area: string) => {
    setSelectedDivision(division)
    setSelectedArea(area)
    setFilter({
      targetField: '교과목명',
      keyword: '',
      division,
      area,
    })
  }

  return (
    <div className="flex h-screen w-full bg-[#f4f4f5] p-3 sm:p-4 text-zinc-900 overflow-hidden font-sans">
      {/* 좌측 사이드바 메뉴 (design_ref1.jpg 스타일) */}
      <CourseSidebar
        selectedDivision={selectedDivision}
        selectedArea={selectedArea}
        onSelect={handleSidebarSelect}
      />

      {/* 오른쪽 메인 콘텐츠 영역 */}
      <main className="flex-1 ml-3 sm:ml-4 flex flex-col h-full overflow-hidden">
        {/* 상단 검색바 및 우측 상단 장바구니 / 로그인 링크 */}
        <CourseSearchBar
          onSearch={(newFilter) => setFilter(newFilter)}
          onReset={() => setFilter(null)}
          isFiltered={isFiltered}
          onOpenLogin={openLoginModal}
        />

        {/* 메인 리스트 영역 */}
        <div className="flex-1 overflow-y-auto pr-2 pb-8 space-y-8 scrollbar-thin scrollbar-thumb-zinc-300">
          {/* 검색 상태일 때 결과 표시 */}
          {isFiltered ? (
            <section>
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-zinc-900 text-white">
                    <SearchCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-zinc-900 tracking-tight">검색 결과</h2>
                    <p className="text-[11px] text-zinc-500">
                      {filter?.division && `[${filter.division}] `}
                      {filter?.area && `[${filter.area}] `}
                      {filter?.keyword && `"${filter.keyword}" (${filter.targetField === '교과목명' ? '과목명' : '교수명'})`}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-zinc-600 font-mono font-medium bg-zinc-200/80 px-2.5 py-1 rounded-full">
                  총 {filteredCourses.length}개 과목
                </span>
              </div>

              {filteredCourses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-zinc-200/80 p-12 text-center flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 mb-3">
                    <Inbox className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-800">일치하는 교과목이 없습니다</h3>
                  <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                    검색어의 철자를 확인하시거나, 선택된 이수구분 및 이수영역 조건을 변경해 보세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilter(null)}
                    className="mt-4 px-4 py-2 bg-zinc-900 hover:bg-black text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    전체 추천 목록 보기
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {filteredCourses.map((course) => (
                    <CourseCard key={course.순번 || course.학수번호} course={course} />
                  ))}
                </div>
              )}
            </section>
          ) : (
            /* 기본 상태: 섹션별 랜덤 교과목 (학문의기초 / 핵심교양 / 심화교양 각 8개) */
            <>
              {/* 섹션 1: 학문의 기초 (기초교양 - 4개씩 2줄 = 8개) */}
              <section>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-zinc-200/80 text-zinc-700">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-zinc-900 tracking-tight">학문의 기초</h2>
                      <p className="text-[11px] text-zinc-500">기초교양 영역의 추천 과목 목록</p>
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">{initialBasicCourses.length}개 과목</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {initialBasicCourses.map((course) => (
                    <CourseCard key={course.순번 || course.학수번호} course={course} />
                  ))}
                </div>
              </section>

              {/* 섹션 2: 핵심교양 (4개씩 2줄 = 8개) */}
              <section>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-100/70 text-amber-800">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-zinc-900 tracking-tight">핵심교양</h2>
                      <p className="text-[11px] text-zinc-500">인문, 사회, 과학기술 등 핵심교양 추천 과목</p>
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">{initialCoreCourses.length}개 과목</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {initialCoreCourses.map((course) => (
                    <CourseCard key={course.순번 || course.학수번호} course={course} />
                  ))}
                </div>
              </section>

              {/* 섹션 3: 심화교양 (4개씩 2줄 = 8개) */}
              <section>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-100/70 text-blue-800">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-zinc-900 tracking-tight">심화교양</h2>
                      <p className="text-[11px] text-zinc-500">전공 연계 및 폭넓은 소양을 위한 심화교양 추천 과목</p>
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">{initialDeepCourses.length}개 과목</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {initialDeepCourses.map((course) => (
                    <CourseCard key={course.순번 || course.학수번호} course={course} />
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {/* 로그인 팝업 모달 */}
      <LoginModal isOpen={isLoginModalOpen} onClose={closeLoginModal} />
    </div>
  )
}
