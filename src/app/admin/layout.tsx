import { Suspense, type ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { hasAdminSession } from '@/lib/admin-session'
import { AdminAccess, AdminLoading } from './AdminAccess'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <ProtectedAdmin>{children}</ProtectedAdmin>
    </Suspense>
  )
}

async function ProtectedAdmin({ children }: { children: ReactNode }) {
  await connection()
  if (!(await hasAdminSession())) redirect('/')

  return <AdminAccess>{children}</AdminAccess>
}
