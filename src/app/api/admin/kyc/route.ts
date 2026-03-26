import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { getCrmContactUrl } from '@/lib/zohoPortalUrls'

const KYC_BUCKET = 'kyc-documents'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Admin not configured' }, { status: 500 })
  const { data: orders } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, user_id, kyc_status, kyc_rejection_reason')
    .eq('kyc_status', 'SUBMITTED')
    .order('created_at', { ascending: false })
  if (!orders?.length) return NextResponse.json([])
  const userIds = Array.from(new Set(orders.map((o) => o.user_id)))

  const [{ data: profiles }, { data: contactMappings }, { data: zohoSettings }] = await Promise.all([
    supabaseAdmin.from('user_profiles').select('user_id, full_name, phone, email, college_name, address_line1, city, state, pincode, permanent_address_line1, permanent_city, id_type, id_number, college_id_url, house_rent_agreement_url').in('user_id', userIds),
    supabaseAdmin.from('zoho_crm_contact_mapping').select('user_id, zoho_crm_contact_id').in('user_id', userIds),
    supabaseAdmin.from('zoho_settings').select('datacenter').limit(1).single(),
  ])

  const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]))
  const contactMap = new Map((contactMappings || []).map((m) => [m.user_id, m.zoho_crm_contact_id]))
  const dc = zohoSettings?.datacenter || process.env.ZOHO_DATACENTER || 'com'

  const result = await Promise.all(orders.map(async (o) => {
    const profile = profileMap.get(o.user_id)
    const zoho_crm_contact_id = contactMap.get(o.user_id) ?? null
    const zoho_crm_contact_url = zoho_crm_contact_id ? getCrmContactUrl(zoho_crm_contact_id, dc) : null
    if (!profile) return { ...o, profile, zoho_crm_contact_id, zoho_crm_contact_url }
    let college_id_signed_url: string | null = null
    let house_rent_agreement_signed_url: string | null = null
    if (profile.college_id_url && supabaseAdmin) {
      const { data } = await supabaseAdmin.storage.from(KYC_BUCKET).createSignedUrl(profile.college_id_url, 3600)
      college_id_signed_url = data?.signedUrl || null
    }
    if (profile.house_rent_agreement_url && supabaseAdmin) {
      const { data } = await supabaseAdmin.storage.from(KYC_BUCKET).createSignedUrl(profile.house_rent_agreement_url, 3600)
      house_rent_agreement_signed_url = data?.signedUrl || null
    }
    return {
      ...o,
      zoho_crm_contact_id,
      zoho_crm_contact_url,
      profile: {
        ...profile,
        college_id_signed_url,
        house_rent_agreement_signed_url,
      },
    }
  }))
  return NextResponse.json(result)
}
