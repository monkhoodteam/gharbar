/**
 * Zoho Books webhook endpoint - receives notifications when payments are recorded.
 *
 * Setup: Create a Workflow Rule in Zoho Books:
 *   1. Settings > Workflow Rules > + New Workflow Rule
 *   2. Module: Invoices
 *   3. Trigger: When Status is Paid
 *   4. Action: Webhook
 *   5. Configure webhook: URL = https://YOUR_DOMAIN/api/webhooks/zoho-books
 *      Method: POST, Body: Default Payload (sends full invoice JSON)
 *   6. Optional: Add token header for ZOHO_BOOKS_WEBHOOK_TOKEN verification
 *
 * When an invoice is marked Paid, we set pro_rata_paid_at on the linked order.
 * Matching: invoice.salesorder_id -> zoho_order_mapping, or reference_number -> order_number.
 */

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { getInvoice } from '@/lib/zohoBooks'
import { updateCrmDealFromOrder } from '@/lib/zohoSyncOrder'
import type { ZohoSettings } from '@/lib/zohoBooks'

function isPaid(status: string | undefined): boolean {
  if (!status) return false
  return status.toLowerCase() === 'paid'
}

function extractInvoiceData(
  body: Record<string, unknown>
): {
  invoice_id?: string
  salesorder_id?: string
  reference_number?: string
  status?: string
} | null {
  // Default Payload may wrap in "invoice" or send flat
  const inv = body.invoice as Record<string, unknown> | undefined
  const data = inv ?? body
  if (!data || typeof data !== 'object') return null

  const id = data.invoice_id ?? data.invoiceId
  const soId = data.salesorder_id ?? data.salesorderId
  const ref = data.reference_number ?? data.referenceNumber
  const status = data.status as string | undefined

  return {
    invoice_id: typeof id === 'string' ? id : undefined,
    salesorder_id: typeof soId === 'string' ? soId : undefined,
    reference_number: typeof ref === 'string' ? ref : undefined,
    status,
  }
}

export async function POST(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const invoiceData = extractInvoiceData(body)
  if (!invoiceData?.invoice_id) {
    return NextResponse.json({ ok: true, message: 'Ignored - no invoice_id' })
  }

  // Optional: verify token
  const expectedToken = process.env.ZOHO_BOOKS_WEBHOOK_TOKEN
  const authHeader = request.headers.get('authorization')
  const token = authHeader?.replace(/^Bearer\s+/i, '') ?? (body.token as string)
  if (expectedToken && token && token !== expectedToken) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) {
    return NextResponse.json({ error: 'Zoho not connected' }, { status: 500 })
  }

  let salesorderId = invoiceData.salesorder_id
  let referenceNumber = invoiceData.reference_number
  let status = invoiceData.status

  // If webhook payload is minimal, fetch invoice from API
  if ((!salesorderId && !referenceNumber) || !isPaid(status)) {
    try {
      const inv = await getInvoice(settings as ZohoSettings, invoiceData.invoice_id)
      if (inv) {
        salesorderId = salesorderId ?? inv.salesorder_id
        referenceNumber = referenceNumber ?? inv.reference_number
        status = status ?? inv.status
      }
    } catch (e) {
      console.error('Zoho Books webhook: failed to fetch invoice', invoiceData.invoice_id, e)
    }
  }

  if (!isPaid(status)) {
    return NextResponse.json({ ok: true, message: 'Ignored - invoice not paid' })
  }

  const now = new Date().toISOString()
  let orderId: string | null = null

  // Match by salesorder_id first
  if (salesorderId) {
    const { data: mapping } = await supabaseAdmin
      .from('zoho_order_mapping')
      .select('order_id')
      .eq('zoho_sales_order_id', salesorderId)
      .single()
    orderId = mapping?.order_id ?? null
  }

  // Fallback: match by reference_number (order_number)
  if (!orderId && referenceNumber) {
    const { data: order } = await supabaseAdmin
      .from('orders')
      .select('id')
      .eq('order_number', referenceNumber.trim())
      .limit(1)
      .single()
    orderId = order?.id ?? null
  }

  if (!orderId) {
    return NextResponse.json({ ok: true, message: 'Ignored - no matching order' })
  }

  const { error } = await supabaseAdmin
    .from('orders')
    .update({ pro_rata_paid_at: now })
    .eq('id', orderId)

  if (error) {
    console.error('Zoho Books webhook: failed to update order', orderId, error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Fire-and-forget: sync CRM Deal to Closed Won
  updateCrmDealFromOrder(orderId).catch((e) => console.error('CRM sync after payment failed', orderId, e))

  return NextResponse.json({ ok: true, order_id: orderId })
}
