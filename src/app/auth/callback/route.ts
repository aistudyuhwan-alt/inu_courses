import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Supabase users 테이블 자동 연동
      try {
        const { id, email, user_metadata } = data.user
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
      } catch (err) {
        console.error('Failed to sync user to database:', err)
      }

      // 로그인이 이루어지면 메인 페이지로 이동
      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'

      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`)
      } else {
        return NextResponse.redirect(`${origin}${next}`)
      }
    }
  }

  // 로그인 실패 시 메인으로 리디렉트
  return NextResponse.redirect(`${origin}/`)
}
