'use client'

import Link from 'next/link'
import { LogIn, ShoppingCart } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { UserProfilePopover } from '@/components/UserProfilePopover'

const actionClass = 'inline-flex shrink-0 items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-zinc-200 hover:bg-zinc-100 hover:text-black sm:px-2.5'

export function CourseHeaderActions({ onOpenLogin, showOrders = true }: {
  onOpenLogin?: () => void
  showOrders?: boolean
}) {
  const { user, isLoading } = useAuth()
  const { cartCount, openLoginModal } = useCart()

  return (
    <nav aria-label="수강 신청 메뉴" className="flex flex-wrap items-center gap-2 sm:gap-3">
      {showOrders && (user ? (
        <Link href="/orders" className={actionClass}>주문내역</Link>
      ) : (
        <button type="button" onClick={openLoginModal} className={actionClass}>주문내역</button>
      ))}
      <Link href="/cart" className={actionClass}>
        <span className="relative">
          <ShoppingCart aria-hidden="true" className="size-4" />
          {cartCount > 0 && (
            <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </span>
        장바구니
      </Link>
      <span aria-hidden="true" className="h-3.5 w-px bg-zinc-200" />
      {isLoading ? (
        <div className="size-8 animate-pulse rounded-full bg-zinc-100" />
      ) : user ? (
        <UserProfilePopover />
      ) : (
        <button type="button" onClick={onOpenLogin ?? openLoginModal} className={actionClass}>
          <LogIn aria-hidden="true" className="size-3.5 text-zinc-500" />
          로그인
        </button>
      )}
    </nav>
  )
}
