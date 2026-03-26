'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'

interface Order {
  id: string
  order_number: string | null
  order_status?: string | null
  status?: string
  kyc_status?: string | null
  delivery_status?: string | null
  total_monthly_rent: number
  payable_now_total?: number | null
  pro_rata_total?: number | null
  payable_now?: number
  payable_at_delivery?: number
  delivery_date: string
  created_at: string
}

export default function MyOrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const uid = user.id

    async function fetchOrders() {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, order_status, status, kyc_status, delivery_status, total_monthly_rent, payable_now_total, pro_rata_total, payable_now, payable_at_delivery, delivery_date, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })

      if (!error) setOrders(data || [])
      setLoading(false)
    }

    fetchOrders()
  }, [user])

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">My Orders</h1>
        <p className="text-gray-600 mb-8">Please log in to view your orders.</p>
        <Link href="/login?redirect=/portal/orders" className="text-gharbar-primary font-medium hover:underline">
          Login
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-2xl md:text-3xl font-bold text-gharbar-dark mb-8">My Orders</h1>

      {loading ? (
        <p className="text-gray-600">Loading...</p>
      ) : orders.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-600 mb-8">No orders yet.</p>
          <Link
            href="/products"
            className="inline-flex px-6 py-3 bg-gharbar-primary text-white font-medium rounded-md hover:bg-gharbar-accent transition"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/portal/orders/${order.order_number || order.id}`}
              className="block p-4 bg-white border border-gray-200 rounded-lg hover:border-gharbar-primary/30 transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm text-gray-500">{order.order_number || `${order.id.slice(0, 8)}...`}</p>
                  <p className="font-medium text-gharbar-dark">
                    ₹{order.total_monthly_rent}/mo · {order.order_status ?? order.status ?? 'BOOKED'}
                  </p>
                  <p className="text-sm text-gray-500">
                    KYC: {order.kyc_status || 'NOT_STARTED'} · Delivery: {new Date(order.delivery_date).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gharbar-primary">₹{order.payable_now_total ?? order.payable_now ?? 0} paid</p>
                  <p className="text-sm text-gray-500">₹{order.pro_rata_total ?? order.payable_at_delivery ?? 0} at delivery</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-8">
        <Link href="/products" className="text-gharbar-primary font-medium hover:underline">
          ← Back to products
        </Link>
      </div>
    </div>
  )
}
