'use client'

import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import {
  getDeliveryCharge,
  getProRataRent,
  getSecurityDeposit,
  calculateGst,
  getMinDeliveryDate,
  getMaxDeliveryDate,
} from '@/lib/cartCalculations'

export interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
}

export interface CartTotals {
  totalMonthlyRent: number
  securityDeposit: number
  deliveryCharge: number
  deliveryGst: number
  payableNowTotal: number
  proRataRent: number
  proRataGst: number
  proRataTotal: number
  proRataRemainingDays: number
  proRataTotalDays: number
}

interface CartContextType {
  items: CartItem[]
  deliveryDate: Date
  setDeliveryDate: (date: Date) => void
  getMinDeliveryDate: () => Date
  getMaxDeliveryDate: () => Date
  addToCart: (id: string, name: string, price: number, quantity?: number) => void
  removeFromCart: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  clearCart: () => void
  getQuantity: (id: string) => number
  totalItems: number
  totalPrice: number
  getTotals: () => CartTotals
}

const CartContext = createContext<CartContextType | null>(null)

function getDefaultDeliveryDate(): Date {
  const d = getMinDeliveryDate()
  return d
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [deliveryDate, setDeliveryDateState] = useState<Date>(getDefaultDeliveryDate)

  const setDeliveryDate = useCallback((date: Date) => {
    setDeliveryDateState(date)
  }, [])

  const addToCart = useCallback((id: string, name: string, price: number, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === id)
      if (existing) {
        return prev.map((i) =>
          i.id === id ? { ...i, quantity: i.quantity + quantity } : i
        )
      }
      return [...prev, { id, name, price, quantity }]
    })
  }, [])

  const removeFromCart = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(id)
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantity } : i))
    )
  }, [removeFromCart])

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  const getQuantity = useCallback(
    (id: string) => items.find((i) => i.id === id)?.quantity ?? 0,
    [items]
  )

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)
  const totalPrice = items.reduce((sum, i) => sum + i.price * i.quantity, 0)

  const getTotals = useCallback((): CartTotals => {
    const totalMonthlyRent = totalPrice
    const securityDeposit = getSecurityDeposit(totalMonthlyRent)
    const deliveryCharge = getDeliveryCharge(totalMonthlyRent)
    const deliveryGst = calculateGst(deliveryCharge)
    const payableNowTotal = securityDeposit + deliveryCharge + deliveryGst

    const { amount: proRataRent, remainingDays: proRataRemainingDays, totalDaysInMonth: proRataTotalDays } = getProRataRent(totalMonthlyRent, deliveryDate)
    const proRataGst = calculateGst(proRataRent)
    const proRataTotal = proRataRent + proRataGst

    return {
      totalMonthlyRent,
      securityDeposit,
      deliveryCharge,
      deliveryGst,
      payableNowTotal,
      proRataRent,
      proRataGst,
      proRataTotal,
      proRataRemainingDays,
      proRataTotalDays,
    }
  }, [totalPrice, deliveryDate])

  return (
    <CartContext.Provider
      value={{
        items,
        deliveryDate,
        setDeliveryDate,
        getMinDeliveryDate,
        getMaxDeliveryDate,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getQuantity,
        totalItems,
        totalPrice,
        getTotals,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
