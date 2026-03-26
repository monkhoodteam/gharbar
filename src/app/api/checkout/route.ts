import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { generateOrderNumber } from '@/lib/orderNumber'
import { generateCustomerId } from '@/lib/customerId'
import { runAdvancePaymentFlow } from '@/lib/orderToBillingFlow'
import type { CartItem, CartTotals } from '@/context/CartContext'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const {
    items,
    totals,
    deliveryDate,
    contact,
  }: {
    items: CartItem[]
    totals: CartTotals
    deliveryDate: string
    contact?: {
      firstName: string
      lastName: string
      phone: string
      altPhone?: string
      email: string
      college?: string
      addressLine1: string
      city: string
      state: string
      pincode: string
    }
  } = body
  if (!items?.length || !totals || !deliveryDate) {
    return NextResponse.json({ error: 'items, totals, and deliveryDate required' }, { status: 400 })
  }
  if (!contact?.firstName?.trim() || !contact?.lastName?.trim() || !contact?.phone?.trim() || !contact?.email?.trim() || !contact?.addressLine1?.trim() || !contact?.city?.trim() || !contact?.state?.trim() || !contact?.pincode?.trim()) {
    return NextResponse.json({ error: 'Contact details required: firstName, lastName, phone, email, addressLine1, city, state, pincode' }, { status: 400 })
  }

  const deliveryDateStr = deliveryDate.slice(0, 10)
  const orderNumber = generateOrderNumber()
  const fullName = `${contact.firstName.trim()} ${contact.lastName.trim()}`.trim()

  const contactUpdates = {
    first_name: contact.firstName.trim(),
    last_name: contact.lastName.trim(),
    full_name: fullName,
    phone: contact.phone.trim(),
    alternate_phone: contact.altPhone?.trim() || null,
    email: contact.email.trim(),
    college_name: contact.college?.trim() || null,
    address_line1: contact.addressLine1.trim(),
    city: contact.city.trim(),
    state: contact.state.trim(),
    pincode: contact.pincode.trim(),
    updated_at: new Date().toISOString(),
  }
  const { data: existingProfile } = await supabase.from('user_profiles').select('user_id, customer_id').eq('user_id', user.id).single()
  if (existingProfile) {
    const updates = existingProfile.customer_id ? contactUpdates : { ...contactUpdates, customer_id: generateCustomerId() }
    const { error: profileError } = await supabase.from('user_profiles').update(updates).eq('user_id', user.id)
    if (profileError) return NextResponse.json({ error: `Could not save contact details: ${profileError.message}` }, { status: 500 })
  } else {
    const customerId = generateCustomerId()
    const { error: profileError } = await supabase.from('user_profiles').insert({
      user_id: user.id,
      customer_id: customerId,
      ...contactUpdates,
      id_type: 'aadhaar',
      id_number: '',
      status: 'pending',
    })
    if (profileError) return NextResponse.json({ error: `Could not save contact details: ${profileError.message}` }, { status: 500 })
  }

  const orderPayload = {
    user_id: user.id,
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
    return NextResponse.json({ error: orderError.message }, { status: 500 })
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
    return NextResponse.json({ error: itemsError.message }, { status: 500 })
  }

  // Order-to-billing: CRM Contact/Deal (Advance Paid), Books Sales Order, Invoice #1 (advance) marked PAID
  try {
    await runAdvancePaymentFlow({ orderId })
  } catch (e) {
    console.error('Zoho order-to-billing (advance) failed:', e)
    // Don't fail checkout - order is created; admin can retry via POST /api/orders/[orderId]/advance-payment-success
  }

  return NextResponse.json({ orderId, orderNumber })
}
