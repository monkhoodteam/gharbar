import { supabase } from '@/lib/supabase'
import type { CartItem, CartTotals } from '@/context/CartContext'
import { generateOrderNumber } from './orderNumber'

export async function createOrder(params: {
  userId: string
  items: CartItem[]
  totals: CartTotals
  deliveryDate: Date
}): Promise<{ orderId: string; orderNumber: string } | { error: string }> {
  const { userId, items, totals, deliveryDate } = params

  const deliveryDateStr = deliveryDate.toISOString().slice(0, 10)
  const orderNumber = generateOrderNumber()

  const orderPayload: Record<string, unknown> = {
    user_id: userId,
    order_number: orderNumber,
    status: 'BOOKED',
    order_status: 'BOOKED',
    kyc_status: 'NOT_STARTED',
    delivery_status: 'ON_HOLD',
    delivery_date_status: 'TENTATIVE',
    total_monthly_rent: totals.totalMonthlyRent,
    security_deposit: totals.securityDeposit,
    delivery_charge: totals.deliveryCharge,
    delivery_gst: totals.deliveryGst,
    payable_now_total: totals.payableNowTotal,
    pro_rata_rent: totals.proRataRent,
    pro_rata_gst: totals.proRataGst,
    pro_rata_total: totals.proRataTotal,
    payable_now: totals.payableNowTotal,
    payable_at_delivery: totals.proRataTotal,
    delivery_date: deliveryDateStr,
  }

  const { data: orderData, error: orderError } = await supabase
    .from('orders')
    .insert(orderPayload)
    .select('id')
    .single()

  if (orderError) {
    return { error: orderError.message }
  }

  const orderId = orderData.id

  const orderItems = items.map((item) => ({
    order_id: orderId,
    product_id: item.id,
    product_name: item.name,
    monthly_rent: item.price,
    quantity: item.quantity,
    subtotal: item.price * item.quantity,
  }))

  const { error: itemsError } = await supabase.from('order_items').insert(orderItems)

  if (itemsError) {
    await supabase.from('orders').delete().eq('id', orderId)
    return { error: itemsError.message }
  }

  return { orderId, orderNumber }
}
