'use client'

import React, { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import { LogOut, User as UserIcon, FileText } from 'lucide-react'

export function UserProfilePopover() {
  const { user, signOut } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // 외부 클릭 시 팝오버 닫기
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    }
  }, [])

  if (!user) return null

  const userMeta = user.user_metadata || {}
  const fullName = userMeta.full_name || userMeta.name || user.email?.split('@')[0] || '사용자'
  const email = user.email || ''
  const avatarUrl = userMeta.avatar_url || userMeta.picture || ''

  // 마우스 진입 시 즉시 열기 및 닫힘 타이머 취소
  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setIsOpen(true)
  }

  // 마우스 벗어날 때 약간의 여유(300ms)를 주어 버튼으로 이동 중 꺼지는 현상 방지
  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false)
    }, 300)
  }

  return (
    <div
      ref={popoverRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* 사용자 프로필 사진 버튼 (호버 및 클릭 모두 지원) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-zinc-300 transition-all focus:outline-none cursor-pointer"
        aria-label="사용자 프로필 메뉴"
      >
        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-zinc-200 border border-zinc-300/80 shadow-sm flex items-center justify-center">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={fullName}
              width={32}
              height={32}
              className="w-full h-full object-cover"
            />
          ) : (
            <UserIcon className="w-4 h-4 text-zinc-500" />
          )}
        </div>
      </button>

      {/* 호버 / 클릭 시 아래에 나타나는 팝오버 창 */}
      {isOpen && (
        <div
          className="absolute right-0 top-full pt-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="w-56 bg-white rounded-2xl shadow-xl border border-zinc-200/90 py-2 px-2.5 space-y-1">
            {/* 프로필 정보 요약 */}
            <div className="flex items-center gap-2.5 p-2 pb-2.5 border-b border-zinc-100">
              <div className="relative w-9 h-9 rounded-full overflow-hidden bg-zinc-100 border border-zinc-200 flex-shrink-0 flex items-center justify-center">
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt={fullName}
                    width={36}
                    height={36}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-4 h-4 text-zinc-500" />
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-zinc-900 truncate">
                  {fullName}
                </span>
                <span className="text-[11px] text-zinc-400 truncate" title={email}>
                  {email}
                </span>
              </div>
            </div>

            {/* 수강신청 내역 링크 바로가기 */}
            <Link
              href="/orders"
              onClick={() => setIsOpen(false)}
              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-zinc-700 hover:text-black hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-500" />
              <span>수강신청 내역</span>
            </Link>

            {/* Sign Out 버튼 */}
            <button
              type="button"
              onClick={async () => {
                setIsOpen(false)
                await signOut()
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
