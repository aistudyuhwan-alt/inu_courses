'use server'

import { authenticateAdmin, clearAdminSession } from '@/lib/admin-session'

export async function verifyAdminPassword(formData: FormData) {
  const password = formData.get('admin-password')
  if (typeof password !== 'string' || password.length > 128) return false
  return authenticateAdmin(password)
}

export async function signOutAdmin() {
  await clearAdminSession()
}
