import 'server-only'

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const cookieName = 'inu_admin_api_session'
const sessionSeconds = 30 * 60

function constantTimeEqual(first: string, second: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(first), digest(second))
}

function sign(expiry: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return null
  return createHmac('sha256', key).update(`inu-courses:admin-session:${expiry}`).digest('base64url')
}

export async function authenticateAdmin(password: string) {
  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminPassword || !constantTimeEqual(password, adminPassword)) return false

  const expiry = String(Math.floor(Date.now() / 1000) + sessionSeconds)
  const signature = sign(expiry)
  if (!signature) throw new Error('Admin session signing is unavailable')

  const store = await cookies()
  store.set(cookieName, `${expiry}.${signature}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: sessionSeconds,
  })
  return true
}

export async function clearAdminSession() {
  const store = await cookies()
  store.set(cookieName, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export async function hasAdminSession() {
  const token = (await cookies()).get(cookieName)?.value
  const match = token?.match(/^(\d{10})\.([\w-]{43})$/)
  if (!match || Number(match[1]) <= Date.now() / 1000) return false

  const signature = sign(match[1])
  return signature !== null && constantTimeEqual(signature, match[2])
}
