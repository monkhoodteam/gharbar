/**
 * Manually sync KYC status from Zoho CRM Contact into the app.
 * Use this when you approved/rejected KYC in CRM but the webhook didn't run (e.g. localhost, or watch expired).
 * POST body: { userId: string }
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { getCrmContact } from '@/lib/zohoCrm'
import type { ZohoSettings } from '@/lib/zohoBooks'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Admin not configured' }, { status: 500 })
  if (process.env.ZOHO_CRM_ENABLED === 'false') {
    return NextResponse.json({ error: 'Zoho CRM is disabled' }, { status: 400 })
  }

  const body = await request.json().catch(() => ({}))
  const userId = body.userId as string | undefined
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 500 })

  const { data: mapping } = await supabaseAdmin
    .from('zoho_crm_contact_mapping')
    .select('zoho_crm_contact_id')
    .eq('user_id', userId)
    .single()
  if (!mapping?.zoho_crm_contact_id) {
    return NextResponse.json({ error: 'No CRM Contact linked for this user. Place an order first so the Contact is created.' }, { status: 404 })
  }

  const contact = await getCrmContact(settings as ZohoSettings, mapping.zoho_crm_contact_id, ['KYC_Status'])
  const kycStatusRaw = contact?.KYC_Status
  const kycStatusStr =
    typeof kycStatusRaw === 'string'
      ? kycStatusRaw
      : kycStatusRaw && typeof kycStatusRaw === 'object' && 'name' in kycStatusRaw && typeof (kycStatusRaw as { name?: string }).name === 'string'
        ? (kycStatusRaw as { name: string }).name
        : ''
  const statusLower = kycStatusStr.trim().toLowerCase()

  const now = new Date().toISOString()
  let profileStatus: 'verified' | 'rejected' | 'pending' | null = null
  let orderUpdates: Record<string, unknown> | null = null

  if (statusLower === 'approve' || statusLower === 'approved') {
    profileStatus = 'verified'
    orderUpdates = {
      kyc_status: 'APPROVED',
      kyc_approved_at: now,
      kyc_rejection_reason: null,
      delivery_status: 'SCHEDULED',
    }
  } else if (statusLower === 'reject' || statusLower === 'rejected') {
    profileStatus = 'rejected'
    orderUpdates = {
      kyc_status: 'REJECTED',
      kyc_rejection_reason: 'Updated from Zoho CRM Contact',
    }
  } else if (statusLower === 'pending') {
    profileStatus = 'pending'
  } else {
    return NextResponse.json(
      { error: `KYC_Status in CRM is "${kycStatusStr}" (not Approve/Approved, Reject/Rejected, or Pending). No update applied.` },
      { status: 400 }
    )
  }

  await supabaseAdmin
    .from('user_profiles')
    .update({ status: profileStatus, updated_at: now })
    .eq('user_id', userId)

  if (orderUpdates && Object.keys(orderUpdates).length > 0) {
    const { data: updated } = await supabaseAdmin
      .from('orders')
      .update(orderUpdates)
      .eq('user_id', userId)
      .eq('kyc_status', 'SUBMITTED')
      .select('id')
    return NextResponse.json({
      ok: true,
      message: `Synced from CRM: profile=${profileStatus}, orders updated=${updated?.length ?? 0}`,
    })
  }

  return NextResponse.json({ ok: true, message: `Profile set to ${profileStatus}. No SUBMITTED orders to update.` })
}
