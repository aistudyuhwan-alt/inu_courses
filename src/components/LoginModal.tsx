'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import { useAuth } from '@/contexts/AuthContext'
import { X, Sparkles, Loader2 } from 'lucide-react'

interface LoginModalProps {
  isOpen: boolean
  onClose: () => void
}

export function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const { signInWithGoogle } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)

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

  if (!isOpen) return null

  const handleGoogleLogin = async () => {
    try {
      setIsSubmitting(true)
      await signInWithGoogle()
    } catch (error) {
      console.error(error)
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      {/* 바깥 배경 클릭 시 닫기 */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* 모달 본체: 메인 페이지 다크/라이트 미니멀 디자인 컨셉 계승 */}
      <div className="relative bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden flex flex-col z-10 p-7 text-center">
        {/* 상단 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="absolute right-4 top-4 p-2 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 상단 Mascot 이미지 배치 */}
        <div className="flex flex-col items-center justify-center pt-2 mb-4">
          <div className="relative w-24 h-24 rounded-2xl overflow-hidden shadow-sm border border-zinc-100 bg-zinc-50 flex items-center justify-center p-1">
            <Image
              src="/Mascot.jpg"
              alt="INU Mascot"
              width={96}
              height={96}
              className="object-contain w-full h-full"
              priority
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200/80 text-[11px] font-medium text-zinc-600 mt-4 mb-2">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>인천대학교 교양 수강신청</span>
          </div>

          <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
            환영합니다!
          </h2>
          <p className="text-xs text-zinc-500 mt-1 leading-relaxed max-w-[240px]">
            로그인 후 이용 가능합니다.
          </p>
          <p className="text-xs text-zinc-500 mt-1 leading-relaxed max-w-[240px]">
            Google 계정으로 간편하게 시작하고 교과목 장바구니를 관리해 보세요.
          </p>
        </div>

        {/* Google 간편 로그인 단일 버튼 (회원가입 구분 불필요) */}
        <div className="mt-4 pt-4 border-t border-zinc-100 space-y-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleGoogleLogin}
            className="w-full h-11 px-4 bg-white hover:bg-zinc-50 border border-zinc-300/90 text-zinc-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-3 transition-all shadow-sm hover:shadow active:scale-[0.99] group disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span className="group-hover:text-black">
              {isSubmitting ? '로그인 요청 중...' : 'Google 계정으로 계속하기'}
            </span>
          </button>

          <p className="text-[10px] text-zinc-400 leading-normal pt-1">
            로그인 시 서비스 이용약관 및 개인정보 처리방침에 동의하게 됩니다.
          </p>
        </div>
      </div>
    </div>
  )
}
