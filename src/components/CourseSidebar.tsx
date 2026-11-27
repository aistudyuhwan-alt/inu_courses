'use client'

import React, { useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { verifyAdminPassword } from '@/app/admin/actions'
import { COURSE_CATEGORIES } from '@/constants/courses'
import {
  Menu as MenuIcon,
  ChevronDown,
  Sparkles,
  BookOpen,
  GraduationCap,
  Layers,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react'

// 이수구분별 대표 아이콘 매핑
const DIVISION_ICONS: Record<string, React.ReactNode> = {
  핵심교양: <Sparkles className="w-4 h-4 text-zinc-300" />,
  심화교양: <BookOpen className="w-4 h-4 text-zinc-300" />,
  기초교양: <GraduationCap className="w-4 h-4 text-zinc-300" />,
}

interface CourseSidebarProps {
  selectedDivision?: string
  selectedArea?: string
  onSelect?: (division: string, area: string) => void
  showAdmin?: boolean
}

export function CourseSidebar({
  selectedDivision = '심화교양',
  selectedArea = '과학기술',
  onSelect,
  showAdmin = true,
}: CourseSidebarProps) {
  // 아코디언 펼침/접힘 상태 관리
  const [openDivisions, setOpenDivisions] = useState<Record<string, boolean>>({
    심화교양: true,
    핵심교양: true,
    기초교양: true,
  })

  const [activeDivision, setActiveDivision] = useState(selectedDivision)
  const [activeArea, setActiveArea] = useState(selectedArea)
  const adminDialog = useRef<HTMLDialogElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const adminTitleId = useId()
  const passwordId = useId()
  const passwordErrorId = useId()
  const router = useRouter()
  const [adminError, setAdminError] = useState('')
  const [verifyingAdmin, setVerifyingAdmin] = useState(false)

  const verifyAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (verifyingAdmin) return

    setVerifyingAdmin(true)
    setAdminError('')
    try {
      if (await verifyAdminPassword(new FormData(event.currentTarget))) {
        window.sessionStorage.setItem('adminAuth', 'true')
        try {
          const previousAccess = window.localStorage.getItem('adminLastAccess')
          window.localStorage.setItem('adminLastAccess', new Date().toISOString())
          if (previousAccess) window.sessionStorage.setItem('adminPreviousAccess', previousAccess)
          else window.sessionStorage.removeItem('adminPreviousAccess')
        } catch {
          // Access remains available when the browser disallows persistent storage.
        }
        adminDialog.current?.close()
        router.push('/admin')
      } else {
        setAdminError('비밀번호가 올바르지 않습니다.')
        passwordInput.current?.focus()
      }
    } catch {
      setAdminError('관리자 인증을 완료하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setVerifyingAdmin(false)
    }
  }

  const toggleDivision = (division: string) => {
    setOpenDivisions((prev) => ({
      ...prev,
      [division]: !prev[division],
    }))
  }

  const handleSelectArea = (division: string, area: string) => {
    setActiveDivision(division)
    setActiveArea(area)
    if (onSelect) {
      onSelect(division, area)
    }
  }

  return (
    <aside className="w-72 bg-[#171717] text-zinc-200 flex flex-col h-full rounded-2xl p-3 shadow-2xl border border-zinc-800 select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between px-3 py-2.5 mb-2">
        <div className="flex items-center gap-2 font-medium text-sm text-zinc-100 tracking-tight">
          <span>Menu</span>
        </div>
        <button
          type="button"
          aria-label="Toggle Navigation"
          className="p-1 text-zinc-400 hover:text-zinc-100 transition-colors rounded-md hover:bg-zinc-800"
        >
          <MenuIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Categories Accordion Section */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-zinc-700">
        {COURSE_CATEGORIES.map((category) => {
          const isOpen = !!openDivisions[category.division]
          const isCategoryActive = activeDivision === category.division
          const icon = DIVISION_ICONS[category.division] || (
            <Layers className="w-4 h-4 text-zinc-300" />
          )

          return (
            <div
              key={category.id}
              className="bg-[#202020] rounded-xl border border-zinc-800/80 overflow-hidden transition-all duration-200"
            >
              {/* 상위 메뉴: 이수구분 (핵심교양, 심화교양, 기초교양) */}
              <button
                type="button"
                onClick={() => toggleDivision(category.division)}
                className={`w-full flex items-center justify-between px-3.5 py-3 text-left transition-colors ${
                  isCategoryActive
                    ? 'text-white font-medium bg-[#272727]'
                    : 'text-zinc-300 hover:bg-[#252525] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1 rounded bg-zinc-800/80 border border-zinc-700/50">
                    {icon}
                  </div>
                  <div>
                    <div className="text-[11px] font-normal tracking-wide text-zinc-400 uppercase">
                      이수구분
                    </div>
                    <div className="text-sm font-medium tracking-tight text-zinc-100">
                      {category.division}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-zinc-400">
                  <span className="text-xs bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-400 font-mono">
                    {category.areas.length}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isOpen ? 'transform rotate-180 text-zinc-200' : ''
                    }`}
                  />
                </div>
              </button>

              {/* 하위 메뉴: 이수영역 */}
              {isOpen && (
                <div className="px-2 py-2 border-t border-zinc-800/70 bg-[#1b1b1b]/80 space-y-1">
                  {category.areas.map((area) => {
                    const isSelected =
                      activeDivision === category.division && activeArea === area

                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => handleSelectArea(category.division, area)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all duration-150 ${
                          isSelected
                            ? 'bg-zinc-800 text-white font-medium shadow-sm border border-zinc-700/60'
                            : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                        }`}
                      >
                        <span className="truncate">{area}</span>
                        {isSelected ? (
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Bottom Preset / Options Bar (참고 디자인의 하단 스타일 반영) */}
      <div className="mt-2 pt-2 border-t border-zinc-800/80 space-y-1.5">
        <div className="flex items-center justify-between px-3 py-2 bg-[#202020] rounded-xl border border-zinc-800/80 text-xs">
          <div className="flex flex-col">
            <span className="text-[10px] text-zinc-400 uppercase">선택 영역</span>
            <span className="text-zinc-200 font-medium truncate max-w-[150px]">
              {activeArea || activeDivision}
            </span>
          </div>
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveDivision('심화교양')
            setActiveArea('과학기술')
            if (onSelect) {
              onSelect('심화교양', '과학기술')
            }
          }}
          className="w-full py-2 bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-medium rounded-xl border border-zinc-700/40 transition-colors"
        >
          초기화
        </button>
        {showAdmin && <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            adminDialog.current?.showModal()
            passwordInput.current?.focus()
          }}
          className="block rounded-md px-3 py-1 text-[10px] font-medium text-zinc-300 opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        >
          관리자
        </button>}
      </div>

      <dialog
        ref={adminDialog}
        aria-labelledby={adminTitleId}
        onCancel={(event) => { if (verifyingAdmin) event.preventDefault() }}
        onClose={() => {
          if (passwordInput.current) passwordInput.current.value = ''
          setAdminError('')
        }}
        className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl backdrop:bg-black/60"
      >
        <form onSubmit={verifyAdmin} className="p-5">
          <h2 id={adminTitleId} className="text-lg font-bold tracking-tight">관리자 인증</h2>
          <p className="mt-1 text-sm text-zinc-600">관리자 비밀번호를 입력하세요.</p>
          <label htmlFor={passwordId} className="mb-1.5 mt-4 block text-sm font-semibold">비밀번호</label>
          <input
            id={passwordId}
            ref={passwordInput}
            name="admin-password"
            type="password"
            required
            maxLength={128}
            autoComplete="current-password"
            aria-invalid={Boolean(adminError)}
            aria-describedby={adminError ? passwordErrorId : undefined}
            onChange={() => setAdminError('')}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-base outline-none focus:border-zinc-500 focus:bg-white"
          />
          {adminError && <p id={passwordErrorId} role="alert" className="mt-1.5 text-sm text-rose-700">{adminError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" disabled={verifyingAdmin} onClick={() => adminDialog.current?.close()} className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-50">
              취소
            </button>
            <button type="submit" disabled={verifyingAdmin} className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50">
              {verifyingAdmin ? '확인 중…' : '확인'}
            </button>
          </div>
        </form>
      </dialog>
    </aside>
  )
}
