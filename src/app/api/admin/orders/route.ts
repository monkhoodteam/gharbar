import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import {
  getBooksSalesOrderUrl,
  getCrmContactUrl,
  getCrmDealUrl,
} from '@/lib/zohoPortalUrls'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Admin not configured' }, { status: 500 })
  const { searchParams } = new URL(request.url)
  const kycStatus = searchParams.get('kyc_status')
  let query = supabaseAdmin.from('orders').select('*').order('created_at', { ascending: false }).limit(100)
  if (kycStatus) query = query.eq('kyc_status', kycStatus)
  const { data: orders, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!orders?.length) return NextResponse.json([])

  const orderIds = orders.map((o) => o.id)
  const userIds = Array.from(new Set(orders.map((o) => o.user_id)))

  const [
    { data: zohoSettings },
    { data: orderMappings },
    { data: dealMappings },
    { data: contactMappings },
  ] = await Promise.all([
    supabaseAdmin.from('zoho_settings').select('datacenter, organization_id').limit(1).single(),
    supabaseAdmin.from('zoho_order_mapping').select('order_id, zoho_sales_order_id').in('order_id', orderIds),
    supabaseAdmin.from('zoho_crm_deal_mapping').select('order_id, zoho_crm_deal_id').in('order_id', orderIds),
    supabaseAdmin.from('zoho_crm_contact_mapping').select('user_id, zoho_crm_contact_id').in('user_id', userIds),
  ])

  const dc = zohoSettings?.datacenter || process.env.ZOHO_DATACENTER || 'com'
  const orgId = zohoSettings?.organization_id
  const orderMap = new Map((orderMappings || []).map((m) => [m.order_id, m.zoho_sales_order_id]))
  const dealMap = new Map((dealMappings || []).map((m) => [m.order_id, m.zoho_crm_deal_id]))
  const contactMap = new Map((contactMappings || []).map((m) => [m.user_id, m.zoho_crm_contact_id]))

  const result = orders.map((order) => {
    const zoho_sales_order_id = orderMap.get(order.id)
    const zoho_crm_deal_id = dealMap.get(order.id)
    const zoho_crm_contact_id = contactMap.get(order.user_id)
    const zoho_links: { books_sales_order?: string; crm_deal?: string; crm_contact?: string } = {}
    if (zoho_sales_order_id) zoho_links.books_sales_order = getBooksSalesOrderUrl(zoho_sales_order_id, dc, orgId)
    if (zoho_crm_deal_id) zoho_links.crm_deal = getCrmDealUrl(zoho_crm_deal_id, dc)
    if (zoho_crm_contact_id) zoho_links.crm_contact = getCrmContactUrl(zoho_crm_contact_id, dc)
    return {
      ...order,
      zoho_sales_order_id: zoho_sales_order_id ?? null,
      zoho_crm_deal_id: zoho_crm_deal_id ?? null,
      zoho_crm_contact_id: zoho_crm_contact_id ?? null,
      zoho_links: Object.keys(zoho_links).length ? zoho_links : undefined,
    }
  })

  return NextResponse.json(result)
}
