import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { createOrGetCrmContact, createCrmDeal } from '@/lib/zohoCrm'
import type { ZohoSettings } from '@/lib/zohoBooks'

/** Sync order to Zoho CRM as a Deal */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

    let body: { order_id?: string }
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const orderId = body?.order_id
    if (!orderId) return NextResponse.json({ error: 'order_id required' }, { status: 400 })

    if (process.env.ZOHO_CRM_ENABLED === 'false') {
      return NextResponse.json(
        { error: 'CRM sync is disabled. Your Zoho client has no CRM scope. Set ZOHO_CRM_ENABLED=true and use a client with ZohoCRM.modules.ALL to sync to CRM.' },
        { status: 400 }
      )
    }

    const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
    if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })

    const { data: order } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', orderId)
      .single()

    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

    const { data: profile } = await supabaseAdmin
      .from('user_profiles')
      .select('user_id, full_name, email, phone, address_line1, address_line2, city, state, pincode, id_type, id_number, college_name, status, gov_id_verified, permanent_address_line1, permanent_address_line2, permanent_city, permanent_state, permanent_pincode, college_id_url, house_rent_agreement_url, father_name, alternate_phone, gov_id_url, selfie_url')
      .eq('user_id', order.user_id)
      .single()

    const shippingAddr = profile
      ? [profile.address_line1, profile.address_line2, profile.city, profile.state, profile.pincode].filter(Boolean).join(', ')
      : undefined
    const permanentAddr = profile
      ? [profile.permanent_address_line1, profile.permanent_address_line2, profile.permanent_city, profile.permanent_state, profile.permanent_pincode]
          .filter(Boolean)
          .join(', ')
      : undefined

    const contactCrmId = await createOrGetCrmContact(
      settings as ZohoSettings,
      (
        await supabaseAdmin
          .from('zoho_crm_contact_mapping')
          .select('zoho_crm_contact_id')
          .eq('user_id', order.user_id)
          .single()
      ).data?.zoho_crm_contact_id ?? null,
      {
        userId: profile?.user_id ?? order.user_id,
        name: profile?.full_name || 'Customer',
        email: profile?.email,
        phone: profile?.phone,
        address: profile?.address_line1,
        city: profile?.city,
        state: profile?.state,
        pincode: profile?.pincode,
        kyc: profile
          ? {
              user_id: profile.user_id,
              phone_whatsapp: undefined,
              alt_number: profile.alternate_phone,
              college_name: profile.college_name,
              father_name: profile.father_name,
              shipping_address: shippingAddr,
              permanent_address: permanentAddr,
              shipping_street: [profile.address_line1, profile.address_line2].filter(Boolean).join(', ') || undefined,
              shipping_city: profile.city,
              shipping_state: profile.state,
              shipping_zip: profile.pincode,
              shipping_country: 'India',
              permanent_street: [profile.permanent_address_line1, profile.permanent_address_line2].filter(Boolean).join(', ') || undefined,
              permanent_city: profile.permanent_city,
              permanent_state: profile.permanent_state,
              permanent_zip: profile.permanent_pincode,
              permanent_country: 'India',
              govt_id_url: profile.gov_id_url,
              college_id_url: profile.college_id_url,
              house_rent_agreement_url: profile.house_rent_agreement_url,
              selfie_url: profile.selfie_url,
              kyc_status: profile.status,
              id_type: profile.id_type,
              id_number: profile.id_number,
              gov_id_verified: profile.gov_id_verified,
            }
          : undefined,
      }
    )

    await supabaseAdmin.from('zoho_crm_contact_mapping').upsert(
      { user_id: order.user_id, zoho_crm_contact_id: contactCrmId },
      { onConflict: 'user_id' }
    )

    const items = (order.order_items || []) as { product_name: string; monthly_rent: number; quantity: number }[]
    const totalRent = items.reduce((sum, i) => sum + (i.monthly_rent || 0) * (i.quantity || 1), 0)
    const amount = (order.payable_now_total || 0) + (order.pro_rata_total || 0) + totalRent * 2 // deposit + delivery + pro-rata + monthly
    const stage = order.kyc_status === 'APPROVED' ? 'Proposal' : order.kyc_status === 'SUBMITTED' ? 'Qualification' : 'Qualification'
    const itemsSummary = items.map((i) => `${i.product_name} × ${i.quantity}`).join(', ')
    const desc = `Gharbar rental order ${order.order_number || order.id}. Items: ${itemsSummary}. Delivery: ${order.delivery_date || 'TBD'}. KYC: ${order.kyc_status || 'NOT_STARTED'}.`

    const booksSoId = (await supabaseAdmin.from('zoho_order_mapping').select('zoho_sales_order_id').eq('order_id', orderId).single()).data?.zoho_sales_order_id ?? undefined

    const dealId = await createCrmDeal(settings as ZohoSettings, {
      dealName: `Rental Order ${order.order_number || order.id}`,
      contactId: contactCrmId,
      amount,
      stage,
      description: desc,
      customFields: {
        Order_Number: order.order_number || order.id,
        Delivery_Date: order.delivery_date || undefined,
        KYC_Status: order.kyc_status || undefined,
        Delivery_Status: order.delivery_status || undefined,
        Items_Summary: itemsSummary || undefined,
        Pro_Rata_Total: order.pro_rata_total ?? undefined,
        Payable_Now_Total: order.payable_now_total ?? undefined,
        KYC_Rejection_Reason: order.kyc_rejection_reason || undefined,
        Zoho_Books_Sales_Order_ID: booksSoId,
      },
    })

    await supabaseAdmin.from('zoho_crm_deal_mapping').upsert(
      { order_id: orderId, zoho_crm_deal_id: dealId },
      { onConflict: 'order_id' }
    )

    return NextResponse.json({ zoho_crm_deal_id: dealId })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'CRM sync failed'
    console.error('Sync to Zoho CRM failed:', e)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
