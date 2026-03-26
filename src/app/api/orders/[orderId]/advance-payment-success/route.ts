/**
 * Call after successful advance payment (payment gateway callback or post-checkout).
 * Runs order-to-billing Steps 1–3: CRM Contact/Deal, Zoho Books Sales Order, Invoice #1 (PAID).
 * Returns: crmContactId, crmDealId, zohoBooksSalesOrderId, invoice1Id.
 */

import { NextRequest, NextResponse } from 'next/server'
import { runAdvancePaymentFlow } from '@/lib/orderToBillingFlow'

export async function POST(
  request: NextRequest,
  context: { params: { orderId: string } | Promise<{ orderId: string }> }
) {
  const params = await Promise.resolve(context.params)
  const orderId = params.orderId
  if (!orderId) {
    return NextResponse.json({ error: 'orderId required' }, { status: 400 })
  }

  try {
    const result = await runAdvancePaymentFlow({ orderId })
    return NextResponse.json(result)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.error('[advance-payment-success]', e)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
