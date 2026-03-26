import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { updateCrmDealFromOrder, updateCrmContactFromUser } from '@/lib/zohoSyncOrder'
import { runDeliveryRentFlow } from '@/lib/orderToBillingFlow'

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } | Promise<{ id: string }> }
) {
  const params = await Promise.resolve(context.params)
  const id = params.id
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Admin not configured' }, { status: 500 })
  const body = await request.json()
  const updates: Record<string, unknown> = {}
  if (body.kyc_status != null) {
    updates.kyc_status = body.kyc_status
    if (body.kyc_status === 'APPROVED') {
      updates.kyc_approved_at = body.kyc_approved_at ?? new Date().toISOString()
      updates.delivery_status = 'SCHEDULED'
      updates.kyc_rejection_reason = null
    } else if (body.kyc_status === 'REJECTED') {
      updates.kyc_approved_at = null
    }
  }
  if (body.kyc_rejection_reason != null) updates.kyc_rejection_reason = body.kyc_rejection_reason
  if (body.kyc_approved_at != null) updates.kyc_approved_at = body.kyc_approved_at
  if (body.delivery_status != null) updates.delivery_status = body.delivery_status
  if (body.out_for_delivery_at != null) updates.out_for_delivery_at = body.out_for_delivery_at
  if (body.delivery_completed_at != null) updates.delivery_completed_at = body.delivery_completed_at
  if (body.pro_rata_paid_at != null) updates.pro_rata_paid_at = body.pro_rata_paid_at

  const { data, error } = await supabaseAdmin.from('orders').update(updates).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Sync user_profiles when admin edits KYC status
  if (body.kyc_status != null && data?.user_id) {
    const profileStatus = body.kyc_status === 'APPROVED' ? 'verified' : body.kyc_status === 'REJECTED' ? 'rejected' : 'pending'
    await supabaseAdmin
      .from('user_profiles')
      .update({ status: profileStatus, updated_at: new Date().toISOString() })
      .eq('user_id', data.user_id)
    updateCrmContactFromUser(data.user_id).catch((e) => console.error('CRM Contact KYC sync failed:', e))
  }

  // Fire-and-forget: sync CRM Deal stage when order is updated
  updateCrmDealFromOrder(id).catch((e) => console.error('CRM Deal sync failed for order', id, e))

  // On delivery confirmation: create Invoice #2 (pro-rata rent) and set Deal stage to "Delivered – Rent Due"
  if (body.delivery_completed_at != null && data?.delivery_date) {
    runDeliveryRentFlow(id, data.delivery_date).catch((e) =>
      console.error('Delivery rent flow (Invoice #2) failed for order', id, e)
    )
  }

  return NextResponse.json(data)
}
