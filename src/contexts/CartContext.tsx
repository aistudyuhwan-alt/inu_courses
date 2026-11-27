'use client'

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/contexts/AuthContext'
import { useOrder } from '@/contexts/OrderContext'
import { Course, CartItem } from '@/types/course'
import { toast } from 'sonner'

interface CartContextType {
  cartItems: CartItem[]
  cartCount: number
  isLoading: boolean
  totalCredits: number
  totalPrice: number
  addToCart: (course: Course) => Promise<boolean>
  removeFromCart: (courseId: number) => Promise<boolean>
  refreshCart: () => void
  isInCart: (courseId: number) => boolean
  isLoginModalOpen: boolean
  openLoginModal: () => void
  closeLoginModal: () => void
}

const CartContext = createContext<CartContextType | undefined>(undefined)
const emptyCart: CartItem[] = []

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id
  const [cart, setCart] = useState<{ ownerId: string; items: CartItem[] }>()
  const [cartRevision, setCartRevision] = useState(0)
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const { isOrdered, overviewLoading, overviewError, refreshOrders } = useOrder()

  const supabase = createClient()
  const cartItems = userId && cart?.ownerId === userId ? cart.items : emptyCart
  const isLoading = Boolean(userId && cart?.ownerId !== userId)
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()

    async function fetchCartItems(ownerId: string) {
      const { data, error } = await supabase
        .from('cart_items')
        .select(`
          id,
          user_id,
          course_id,
          added_at,
          course:courses (*)
        `)
        .eq('user_id', ownerId)
        .order('added_at', { ascending: false })
        .abortSignal(controller.signal)

      if (controller.signal.aborted) return
      if (error) {
        console.error('Error fetching cart items:', error.message)
        setCart((current) => current?.ownerId === ownerId ? current : { ownerId, items: [] })
        return
      }
      setCart({ ownerId, items: data ? data as unknown as CartItem[] : [] })
    }

    void fetchCartItems(userId)
    return () => controller.abort()
  }, [userId, supabase, cartRevision])

  const isInCart = useCallback(
    (courseId: number) => {
      return cartItems.some((item) => Number(item.course_id) === Number(courseId))
    },
    [cartItems]
  )

  // 장바구니에 과목 추가
  const addToCart = useCallback(
    async (course: Course): Promise<boolean> => {
      // 1. 비로그인 상태: 토스트 메시지 안내 및 모달 표시
      if (!user) {
        toast.error('로그인 후 이용 가능합니다')
        setIsLoginModalOpen(true)
        return false
      }

      const courseId = Number(course.순번)

      if (isOrdered(courseId)) {
        toast.info('이미 수강 신청을 완료한 교과목입니다')
        return false
      }
      if (overviewLoading || isLoading) {
        toast.info('장바구니와 수강 신청 내역을 확인 중입니다')
        return false
      }
      if (overviewError) {
        toast.error('수강 신청 내역을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.')
        refreshOrders()
        return false
      }

      if (isInCart(courseId)) {
        toast.info('이미 장바구니에 담긴 교과목입니다')
        return false
      }

      try {
        const { data, error } = await supabase
          .from('cart_items')
          .insert({
            user_id: user.id,
            course_id: courseId,
          })
          .select(`
            id,
            user_id,
            course_id,
            added_at,
            course:courses (*)
          `)
          .single()

        if (error) {
          if (error.code === '23505') {
            toast.info('이미 장바구니에 담긴 교과목입니다')
          } else if (error.code === 'PT409') {
            toast.info('이미 수강 신청을 완료한 교과목입니다')
            refreshOrders()
          } else {
            toast.error('장바구니 담기에 실패했습니다', {
              description: error.message,
            })
          }
          return false
        }

        if (data) {
          const addedItem = data as unknown as CartItem
          setCart((current) => current?.ownerId === user.id
            ? { ...current, items: [addedItem, ...current.items] }
            : current)
          toast.success('장바구니에 담겼습니다')
          return true
        }
      } catch (err) {
        console.error('addToCart error:', err)
        toast.error('오류가 발생했습니다')
      }

      return false
    },
    [user, isOrdered, overviewLoading, isLoading, overviewError, isInCart, refreshOrders, supabase]
  )

  // 장바구니에서 과목 제거
  const removeFromCart = useCallback(
    async (courseId: number): Promise<boolean> => {
      if (!user) {
        toast.error('로그인 후 이용 가능합니다')
        return false
      }

      try {
        const { error } = await supabase
          .from('cart_items')
          .delete()
          .match({ user_id: user.id, course_id: courseId })

        if (error) {
          toast.error('장바구니에서 삭제하지 못했습니다')
          return false
        }

        setCart((current) => current?.ownerId === user.id
          ? { ...current, items: current.items.filter((item) => Number(item.course_id) !== Number(courseId)) }
          : current)
        toast.success('장바구니에서 삭제되었습니다')
        return true
      } catch (err) {
        console.error('removeFromCart error:', err)
        toast.error('오류가 발생했습니다')
        return false
      }
    },
    [user, supabase]
  )

  const refreshCart = useCallback(() => {
    setCartRevision((revision) => revision + 1)
  }, [])

  // 총 학점 및 총 수강가격 계산
  const { totalCredits, totalPrice } = useMemo(() => {
    let credits = 0
    let price = 0

    cartItems.forEach((item) => {
      if (item.course) {
        credits += Number(item.course.학점 || 0)
        price += Number(item.course.수강가격 || 0)
      }
    })

    return { totalCredits: credits, totalPrice: price }
  }, [cartItems])

  const cartCount = cartItems.length

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        isLoading,
        totalCredits,
        totalPrice,
        addToCart,
        removeFromCart,
        refreshCart,
        isInCart,
        isLoginModalOpen,
        openLoginModal: () => setIsLoginModalOpen(true),
        closeLoginModal: () => setIsLoginModalOpen(false),
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
