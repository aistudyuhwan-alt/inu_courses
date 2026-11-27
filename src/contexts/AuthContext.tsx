'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

interface AuthContextType {
  user: User | null
  session: Session | null
  isLoading: boolean
  signInWithGoogle: (redirectTo?: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const supabase = createClient()

  // 사용자 로그인 시 users 테이블에 동기화 보장 (DB 트리거 백업 및 클라이언트 레벨 자동 동기화)
  const syncUserToDatabase = useCallback(async (currentUser: User) => {
    try {
      const { id, email, user_metadata } = currentUser
      const fullName = user_metadata?.full_name || user_metadata?.name || ''
      const avatarUrl = user_metadata?.avatar_url || user_metadata?.picture || ''

      await supabase.from('users').upsert(
        {
          id,
          email,
          full_name: fullName,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
    } catch {
      // 테이블 생성 전이거나 네트워크 오류 시 무시
    }
  }, [supabase])

  useEffect(() => {
    let mounted = true

    // 초기 세션 확인
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setSession(session)
        setUser(session?.user ?? null)
        if (session?.user) {
          syncUserToDatabase(session.user)
        }
        setIsLoading(false)
      }
    })

    // 로그인 / 로그아웃 상태 변화 실시간 감지
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setSession(session)
        setUser(session?.user ?? null)
        if (session?.user) {
          syncUserToDatabase(session.user)
        }
        setIsLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [supabase, syncUserToDatabase])

  // Google OAuth 로그인 실행
  const signInWithGoogle = async (redirectTo?: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : ''
    const callbackUrl = redirectTo || `${origin}/auth/callback`

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: callbackUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    })

    if (error) {
      console.error('Google Sign In Error:', error.message)
      throw error
    }
  }

  // 로그아웃 실행
  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setSession(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
