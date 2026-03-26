import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { updateCrmDealFromOrder, updateCrmContactFromUser } from '@/lib/zohoSyncOrder'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Admin not configured' }, { status: 500 })
  const { orderId, userId } = await request.json()
  if (!orderId || !userId) return NextResponse.json({ error: 'orderId, userId required' }, { status: 400 })

  // Core update (matches reject pattern) – must succeed to remove from KYC review
  const { data: updatedOrders, error: ordersError } = await supabaseAdmin
    .from('orders')
    .update({
      kyc_status: 'APPROVED',
      kyc_rejection_reason: null,
    })
    .eq('user_id', userId)
    .eq('kyc_status', 'SUBMITTED')
    .select('id')

  if (ordersError) {
    console.error('KYC approve orders update failed:', ordersError)
    return NextResponse.json({ error: ordersError.message }, { status: 500 })
  }
  if (!updatedOrders?.length) {
    return NextResponse.json({ error: 'No pending KYC submissions found for this user' }, { status: 400 })
  }

  // Enrich approved orders (best-effort; don't fail the request)
  await supabaseAdmin
    .from('orders')
    .update({
      delivery_status: 'SCHEDULED',
      kyc_approved_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('kyc_status', 'APPROVED')

  const { error: profileError } = await supabaseAdmin
    .from('user_profiles')
    .update({ status: 'verified', updated_at: new Date().toISOString() })
    .eq('user_id', userId)

  if (profileError) {
    console.error('KYC approve profile update failed:', profileError)
    // Orders were updated; don't fail the whole request
  }

  // Fire-and-forget: sync CRM Deal stages and Contact KYC for approved orders
  updateCrmContactFromUser(userId).catch((e) => console.error('CRM Contact KYC sync failed:', e))
  for (const { id } of updatedOrders) {
    updateCrmDealFromOrder(id).catch((e) => console.error('CRM Deal sync failed for order', id, e))
  }

  return NextResponse.json({ success: true })
}
