'use client'

import React, { useState } from 'react'
import { COURSE_CATEGORIES } from '@/constants/courses'
import { Search, RotateCcw } from 'lucide-react'
import { CourseHeaderActions } from '@/components/CourseHeaderActions'

export interface SearchFilter {
  targetField: '교과목명' | '담당교수'
  keyword: string
  division: string
  area: string
}

interface CourseSearchBarProps {
  onSearch: (filter: SearchFilter) => void
  onReset: () => void
  isFiltered?: boolean
  onOpenLogin?: () => void
  onOpenCart?: () => void
}

export function CourseSearchBar({
  onSearch,
  onReset,
  isFiltered,
  onOpenLogin,
}: CourseSearchBarProps) {
  const [targetField, setTargetField] = useState<'교과목명' | '담당교수'>('교과목명')
  const [keyword, setKeyword] = useState('')
  const [selectedDivision, setSelectedDivision] = useState('')
  const [selectedArea, setSelectedArea] = useState('')

  // 선택된 이수구분에 따른 이수영역 옵션 필터
  const currentCategory = COURSE_CATEGORIES.find((c) => c.division === selectedDivision)
  const availableAreas = currentCategory ? currentCategory.areas : []

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    onSearch({
      targetField,
      keyword: keyword.trim(),
      division: selectedDivision,
      area: selectedArea,
    })
  }

  const handleReset = () => {
    setTargetField('교과목명')
    setKeyword('')
    setSelectedDivision('')
    setSelectedArea('')
    onReset()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmit()
    }
  }

  return (
    <div className="bg-white rounded-xl border border-zinc-200/90 shadow-sm p-3 sm:p-4 mb-6">
      {/* 검색창 상단 바: 타이틀 및 우측 상단 장바구니 / 로그인 / 프로필 영역 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-900 tracking-tight">수강 교과목 탐색</span>
          <span className="text-[11px] text-zinc-400">교과목명 또는 교수명으로 빠른 검색</span>
        </div>

        <CourseHeaderActions onOpenLogin={onOpenLogin} />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-2.5 items-center">
        {/* 검색 대상 선택 드롭다운 (교과목명 / 담당교수) */}
        <div className="w-full md:w-36">
          <select
            value={targetField}
            onChange={(e) => setTargetField(e.target.value as '교과목명' | '담당교수')}
            className="w-full h-10 px-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-medium text-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-400 focus:bg-white transition-all cursor-pointer"
          >
            <option value="교과목명">교과목명</option>
            <option value="담당교수">교수명</option>
          </select>
        </div>

        {/* 이수구분 드롭다운 */}
        <div className="w-full md:w-40">
          <select
            value={selectedDivision}
            onChange={(e) => {
              setSelectedDivision(e.target.value)
              setSelectedArea('')
            }}
            className="w-full h-10 px-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-medium text-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-400 focus:bg-white transition-all cursor-pointer"
          >
            <option value="">이수구분 (전체)</option>
            {COURSE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.division}>
                {c.division}
              </option>
            ))}
          </select>
        </div>

        {/* 이수영역 드롭다운 */}
        <div className="w-full md:w-44">
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            disabled={!selectedDivision}
            className={`w-full h-10 px-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-400 focus:bg-white transition-all ${
              !selectedDivision ? 'opacity-50 cursor-not-allowed text-zinc-400' : 'cursor-pointer text-zinc-800'
            }`}
          >
            <option value="">이수영역 (전체)</option>
            {availableAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        {/* 검색어 입력창 */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              targetField === '교과목명'
                ? '교과목명 일부를 입력하세요...'
                : '교수명 일부를 입력하세요...'
            }
            className="w-full h-10 pl-9 pr-4 bg-zinc-50 border border-zinc-200 rounded-lg text-xs placeholder:text-zinc-400 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-400 focus:bg-white transition-all"
          />
        </div>

        {/* 검색 및 초기화 버튼 그룹 */}
        <div className="flex items-center gap-1.5 w-full md:w-auto">
          <button
            type="submit"
            className="flex-1 md:flex-initial h-10 px-5 bg-zinc-900 hover:bg-black text-white rounded-lg text-xs font-medium transition-colors whitespace-nowrap shadow-sm active:scale-[0.99] flex items-center justify-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" />
            <span>검색</span>
          </button>

          {isFiltered && (
            <button
              type="button"
              onClick={handleReset}
              title="검색 조건 초기화"
              className="h-10 px-3 border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-600 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">초기화</span>
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
