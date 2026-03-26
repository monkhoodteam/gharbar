import { supabase } from '@/lib/supabase'

export interface OrderForAgreement {
  id: string
  order_number: string
  user_id: string
  total_monthly_rent: number
  security_deposit: number
  delivery_date: string
  order_items: { product_name: string; monthly_rent: number; quantity: number; subtotal: number }[]
}

export interface AgreementData {
  customerName: string
  customerEmail: string
  deliveryAddress: string
  items: { name: string; rent: number; qty: number; subtotal: number }[]
  totalMonthlyRent: number
  securityDeposit: number
  rentalStartDate: string
  monthlyDueDate: number
  tenureMonths: number
}

const DEFAULT_TERMS = [
  'The Lessee shall pay monthly rent by the due date. Late payment may attract additional charges.',
  'Security deposit is refundable upon return of items in good condition, minus any damages.',
  'The Lessee is responsible for normal wear and tear. Damage beyond normal wear must be compensated.',
  'Items cannot be sublet or transferred without written consent of Gharbar.',
  'Early termination may incur charges as per the rental terms.',
  'Delivery and pick-up are subject to availability. Gharbar reserves the right to reschedule.',
  'The Lessee confirms that the delivery address is correct and they have authority to receive goods.',
]

export const RENTAL_TERMS = DEFAULT_TERMS

export async function getAgreementByOrderId(orderId: string, userId: string) {
  const { data, error } = await supabase
    .from('rental_agreements')
    .select('*')
    .eq('order_id', orderId)
    .eq('user_id', userId)
    .single()
  if (error) return null
  return data
}

export async function createAgreementPlaceholder(orderId: string, userId: string) {
  const { data, error } = await supabase
    .from('rental_agreements')
    .upsert({ order_id: orderId, user_id: userId, status: 'PENDING' }, { onConflict: 'order_id' })
    .select()
    .single()
  if (error) return { error: error.message }
  return { data }
}

export async function signAgreement(
  orderId: string,
  userId: string,
  ipAddress: string,
  pdfUrl?: string
) {
  const { error } = await supabase
    .from('rental_agreements')
    .update({
      status: 'SIGNED',
      signed_at: new Date().toISOString(),
      ip_address: ipAddress,
      pdf_url: pdfUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq('order_id', orderId)
    .eq('user_id', userId)
  return { error: error?.message || null }
}

/** Check if order is eligible for agreement (delivery done + pro-rata paid) */
export function isAgreementEligible(order: { delivery_status?: string | null; delivery_completed_at?: string | null; pro_rata_paid_at?: string | null }) {
  return !!(order.delivery_completed_at && order.pro_rata_paid_at)
}

export function formatAgreementText(data: AgreementData): string {
  const lines: string[] = []
  lines.push('RENTAL AGREEMENT')
  lines.push('')
  lines.push(`Customer: ${data.customerName}`)
  lines.push(`Email: ${data.customerEmail}`)
  lines.push(`Delivery Address: ${data.deliveryAddress}`)
  lines.push('')
  lines.push('Rented Items:')
  data.items.forEach((i) => {
    lines.push(`  - ${i.name}: ₹${i.rent}/mo × ${i.qty} = ₹${i.subtotal}/mo`)
  })
  lines.push(`Total Monthly Rent: ₹${data.totalMonthlyRent}`)
  lines.push(`Security Deposit: ₹${data.securityDeposit}`)
  lines.push(`Rental Start Date: ${data.rentalStartDate}`)
  lines.push(`Monthly Rent Due Date: ${data.monthlyDueDate}th of each month`)
  lines.push(`Tenure: ${data.tenureMonths} months`)
  lines.push('')
  lines.push('Terms & Conditions:')
  DEFAULT_TERMS.forEach((t, i) => lines.push(`  ${i + 1}. ${t}`))
  return lines.join('\n')
}
