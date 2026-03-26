'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import OrderTimeline from '@/components/OrderTimeline'

interface OrderItem {
  product_name: string
  monthly_rent: number
  quantity: number
  subtotal: number
}

interface Order {
  id: string
  order_number: string | null
  order_status?: string | null
  status?: string
  kyc_status?: string | null
  kyc_rejection_reason?: string | null
  delivery_status?: string | null
  delivery_date_status?: string | null
  delivery_completed_at?: string | null
  pro_rata_paid_at?: string | null
  kyc_approved_at?: string | null
  out_for_delivery_at?: string | null
  total_monthly_rent: number
  security_deposit: number
  delivery_charge: number
  delivery_gst?: number
  pro_rata_rent: number
  pro_rata_gst?: number
  pro_rata_total?: number
  payable_now_total?: number
  delivery_date: string
  created_at: string
  order_items: OrderItem[]
}

function isOrderNumber(id: string): boolean {
  return /^GHB-\d{4}-[A-Z0-9]{4}$/.test(id)
}

export default function OrderDetailPage() {
  const params = useParams()
  const id = params.id as string
  const { user } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchOrder = useCallback(async () => {
    if (!user || !id) return
    const query = supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)

    const { data: orderData, error: orderError } = await (
      isOrderNumber(id) ? query.eq('order_number', id) : query.eq('id', id)
    ).single()

    if (orderError || !orderData) {
      setLoading(false)
      return
    }

    const { data: itemsData } = await supabase
      .from('order_items')
      .select('product_name, monthly_rent, quantity, subtotal')
      .eq('order_id', orderData.id)

    setOrder({
      ...orderData,
      order_items: itemsData || [],
    })
    setLoading(false)
  }, [user, id])

  useEffect(() => {
    if (!user || !id) return
    fetchOrder()
  }, [user, id, fetchOrder])

  // Poll for status updates when KYC is SUBMITTED (so user sees approval without refresh)
  useEffect(() => {
    if (!order || order.kyc_status !== 'SUBMITTED') return
    const interval = setInterval(fetchOrder, 15000)
    return () => clearInterval(interval)
  }, [order?.id, order?.kyc_status, fetchOrder])

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600 mb-8">Please log in to view this order.</p>
        <Link href="/login" className="text-gharbar-primary font-medium hover:underline">Login</Link>
      </div>
    )
  }

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 py-16">Loading...</div>
  }

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Order not found</h1>
        <Link href="/portal/orders" className="text-gharbar-primary font-medium hover:underline">
          Back to orders
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <Link href="/portal/orders" className="text-sm text-gharbar-primary hover:underline mb-6 inline-block">
        ← Back to orders
      </Link>

      <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Order {order.order_number || order.id.slice(0, 8) + '...'}</h1>
      <p className="text-sm text-gray-500 mb-4">
        Placed {new Date(order.created_at).toLocaleDateString()} · {order.order_status ?? order.status ?? 'BOOKED'}
      </p>
      {(order.kyc_status === 'NOT_STARTED' || order.kyc_status === 'REJECTED') && (
        <div className="mb-6">
          <Link
            href={`/kyc?order=${order.order_number || order.id}`}
            className="inline-block px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-md hover:bg-amber-700"
          >
            {order.kyc_status === 'REJECTED' ? 'Re-submit KYC' : 'Complete KYC'}
          </Link>
          {order.kyc_rejection_reason && (
            <p className="mt-2 text-sm text-red-600">Rejection reason: {order.kyc_rejection_reason}</p>
          )}
        </div>
      )}
      {order.kyc_status === 'APPROVED' && order.delivery_completed_at && !order.pro_rata_paid_at && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="font-medium text-amber-900 mb-1">Pro-rata payment required</p>
          <p className="text-sm text-amber-800">
            Pay ₹{order.pro_rata_total ?? order.pro_rata_rent} (rent till month-end + GST) at delivery. The rental agreement can be signed only after this payment is confirmed.
          </p>
        </div>
      )}
      {order.kyc_status === 'APPROVED' && order.delivery_completed_at && order.pro_rata_paid_at && (
        <Link
          href={`/portal/orders/${order.order_number || order.id}/agreement`}
          className="inline-block mb-6 px-4 py-2 bg-gharbar-primary text-white text-sm font-medium rounded-md hover:bg-gharbar-accent"
        >
          Sign Rental Agreement
        </Link>
      )}

      <div className="space-y-6">
        <OrderTimeline
          orderId={order.id}
          orderNumber={order.order_number}
          createdAt={order.created_at}
          kycStatus={order.kyc_status as 'NOT_STARTED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'}
          kycApprovedAt={order.kyc_approved_at}
          outForDeliveryAt={order.out_for_delivery_at}
          deliveryCompletedAt={order.delivery_completed_at}
        />

        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-3">Items</h2>
          {order.order_items.map((item, i) => (
            <div key={i} className="flex justify-between py-2 border-b border-gray-100 last:border-0">
              <span>{item.product_name} × {item.quantity}</span>
              <span>₹{item.subtotal}/mo</span>
            </div>
          ))}
          <div className="flex justify-between font-medium pt-2">
            <span>Total monthly rent</span>
            <span>₹{order.total_monthly_rent}/mo</span>
          </div>
        </div>

        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-3">Payment</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Security deposit (refundable, no GST)</span>
              <span>₹{order.security_deposit}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Delivery charges</span>
              <span>₹{order.delivery_charge}</span>
            </div>
            {order.delivery_gst != null && (
              <div className="flex justify-between">
                <span className="text-gray-600">GST @ 18% on delivery</span>
                <span>₹{order.delivery_gst}</span>
              </div>
            )}
            <div className="flex justify-between font-medium pt-2">
              <span>Payable now (paid)</span>
              <span>₹{order.payable_now_total ?? order.security_deposit + order.delivery_charge}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="text-gray-600">Pro-rata rent (pay at delivery, before signing agreement)</span>
              <span>₹{order.pro_rata_rent}</span>
            </div>
            {order.pro_rata_gst != null && (
              <div className="flex justify-between">
                <span className="text-gray-600">GST @ 18% on rent</span>
                <span>₹{order.pro_rata_gst}</span>
              </div>
            )}
            <div className="flex justify-between font-medium pt-1">
              <span>Total at delivery</span>
              <span>₹{order.pro_rata_total ?? order.pro_rata_rent}</span>
            </div>
          </div>
        </div>

        <p className="text-sm text-gray-500">
          Delivery date: {new Date(order.delivery_date).toLocaleDateString()}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Monthly rent due date: {new Date(order.delivery_date).getDate()}th of each month
        </p>
      </div>
    </div>
  )
}
