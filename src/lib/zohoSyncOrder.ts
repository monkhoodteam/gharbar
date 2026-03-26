/**
 * Sync order to Zoho Books and CRM (server-side only, uses supabaseAdmin)
 * Call this after order creation or updates - fire and forget, never throws to caller
 */

import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { createOrGetContact, createOrUpdateItem, createSalesOrder, findItemIdByName } from '@/lib/zohoBooks'
import { createOrGetCrmContact, createCrmDeal, updateCrmContact, updateCrmDeal, buildContactKycFields, formatPhoneForWhatsApp } from '@/lib/zohoCrm'
import type { ZohoSettings } from '@/lib/zohoBooks'

export async function syncOrderToZoho(orderId: string): Promise<{ books?: string; crm?: string; error?: string }> {
  if (!supabaseAdmin) return { error: 'Admin not configured' }

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return { error: 'Zoho not connected' }

  const s = settings as ZohoSettings
  const result: { books?: string; crm?: string; error?: string } = {}

  try {
    // Sync to Books (Sales Order)
    const booksId = await syncOrderToBooks(orderId, s)
    if (booksId) result.books = booksId
  } catch (e) {
    console.error('Zoho Books sync failed:', e)
  }

  // Skip CRM when ZOHO_CRM_ENABLED=false (e.g. server-based client has no CRM scope)
  if (process.env.ZOHO_CRM_ENABLED !== 'false') {
    try {
      const crmId = await syncOrderToCrm(orderId, s)
      if (crmId) result.crm = crmId
    } catch (e) {
      console.error('Zoho CRM sync failed:', e)
    }
  }

  return result
}

/** Map order status to CRM Deal stage */
function getCrmStageFromOrder(order: {
  kyc_status?: string | null
  delivery_completed_at?: string | null
  pro_rata_paid_at?: string | null
  out_for_delivery_at?: string | null
}): string {
  if (order.kyc_status === 'REJECTED') return 'Closed Lost'
  if (order.pro_rata_paid_at && order.delivery_completed_at) return 'Closed Won'
  if (order.delivery_completed_at || order.out_for_delivery_at) return 'Negotiation'
  if (order.kyc_status === 'APPROVED') return 'Proposal'
  if (order.kyc_status === 'SUBMITTED') return 'Qualification'
  return 'Qualification'
}

export type UpdateCrmContactResult = { ok: true } | { ok: false; reason: string }

/**
 * Update CRM Contact with latest KYC. Call when profile/KYC status changes.
 * Returns result so caller can show "updated" vs "no contact linked" vs error.
 */
export async function updateCrmContactFromUser(userId: string): Promise<UpdateCrmContactResult> {
  if (process.env.ZOHO_CRM_ENABLED === 'false' || !supabaseAdmin) {
    return { ok: false, reason: 'CRM sync is disabled' }
  }

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return { ok: false, reason: 'Zoho not connected' }

  const { data: mapping } = await supabaseAdmin
    .from('zoho_crm_contact_mapping')
    .select('zoho_crm_contact_id')
    .eq('user_id', userId)
    .single()
  if (!mapping?.zoho_crm_contact_id) {
    return { ok: false, reason: 'No CRM Contact linked. Place an order first so your Contact is created in CRM.' }
  }

  const { data: profile } = await supabaseAdmin
    .from('user_profiles')
    .select('user_id, customer_id, full_name, first_name, last_name, phone, email, address_line1, address_line2, city, state, pincode, id_type, id_number, college_name, status, gov_id_verified, permanent_address_line1, permanent_address_line2, permanent_city, permanent_state, permanent_pincode, college_id_url, house_rent_agreement_url, father_name, alternate_phone, gov_id_url, selfie_url')
    .eq('user_id', userId)
    .single()
  if (!profile) return { ok: false, reason: 'Profile not found' }

  const shippingAddr = [profile.address_line1, profile.address_line2, profile.city, profile.state, profile.pincode]
    .filter(Boolean)
    .join(', ')
  const permanentAddr = [profile.permanent_address_line1, profile.permanent_address_line2, profile.permanent_city, profile.permanent_state, profile.permanent_pincode]
    .filter(Boolean)
    .join(', ')

  const kyc = {
    user_id: profile.customer_id ?? profile.user_id,
    phone_whatsapp: formatPhoneForWhatsApp(profile.phone),
    alt_number: profile.alternate_phone,
    college_name: profile.college_name,
    father_name: profile.father_name,
    shipping_address: shippingAddr || undefined,
    permanent_address: permanentAddr || undefined,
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
  const nameParts = (profile.full_name || '').trim().split(/\s+/)
  const firstName = profile.first_name ?? nameParts[0] ?? 'Customer'
  const lastName = profile.last_name ?? (nameParts.slice(1).join(' ') || firstName)
  const baseFields: Record<string, unknown> = {
    First_Name: firstName,
    Last_Name: lastName,
    Email: profile.email || undefined,
    Phone: profile.phone ? formatPhoneForWhatsApp(profile.phone) : undefined,
    Mailing_Street: [profile.address_line1, profile.address_line2].filter(Boolean).join(', ') || undefined,
    Mailing_City: profile.city || undefined,
    Mailing_State: profile.state || undefined,
    Mailing_Zip: profile.pincode || undefined,
  }
  const kycFields = buildContactKycFields(kyc)
  const updates = Object.fromEntries(
    Object.entries({ ...baseFields, ...kycFields }).filter(([, v]) => v !== undefined)
  )
  try {
    await updateCrmContact(settings as ZohoSettings, mapping.zoho_crm_contact_id, updates)
    return { ok: true }
  } catch (e) {
    console.error('CRM Contact KYC update failed:', e)
    throw e
  }
}

/**
 * Update existing CRM Deal when order status changes. Call after KYC approve/reject, delivery, pro-rata paid.
 * Does nothing if no Deal is mapped (e.g. order never synced to CRM).
 */
export async function updateCrmDealFromOrder(orderId: string): Promise<void> {
  if (process.env.ZOHO_CRM_ENABLED === 'false' || !supabaseAdmin) return

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return

  const { data: mapping } = await supabaseAdmin.from('zoho_crm_deal_mapping').select('zoho_crm_deal_id').eq('order_id', orderId).single()
  if (!mapping?.zoho_crm_deal_id) return

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .single()
  if (!order) return

  const stage = getCrmStageFromOrder(order)
  const items = (order.order_items || []) as { product_name: string; quantity: number }[]
  const itemsSummary = items.map((i) => `${i.product_name} × ${i.quantity}`).join(', ')
  const { data: booksMapping } = await supabaseAdmin.from('zoho_order_mapping').select('zoho_sales_order_id').eq('order_id', orderId).single()

  try {
    await updateCrmDeal(settings as ZohoSettings, mapping.zoho_crm_deal_id, {
      Stage: stage,
      order_number: order.order_number || order.id,
      delivery_date: order.delivery_date || undefined,
      kyc_status: order.kyc_status || undefined,
      delivery_status: order.delivery_status || undefined,
      items_summary: itemsSummary || undefined,
      pro_rata_total: order.pro_rata_total ?? undefined,
      payable_now_total: order.payable_now_total ?? undefined,
      kyc_rejection_reason: order.kyc_rejection_reason || undefined,
      zoho_books_sales_order_id: booksMapping?.zoho_sales_order_id,
    })
  } catch (e) {
    console.error('Zoho CRM Deal update failed:', e)
  }
}

async function syncOrderToBooks(orderId: string, settings: ZohoSettings): Promise<string | null> {
  if (!supabaseAdmin) return null
  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .single()
  if (!order) return null

  const { data: profile } = await supabaseAdmin
    .from('user_profiles')
    .select('full_name, email, phone, address_line1, city, state, pincode')
    .eq('user_id', order.user_id)
    .single()

  const contactZohoId = await createOrGetContact(
    settings,
    (await supabaseAdmin.from('zoho_contact_mapping').select('zoho_contact_id').eq('user_id', order.user_id).single()).data?.zoho_contact_id ?? null,
    {
      name: profile?.full_name || 'Customer',
      email: profile?.email,
      phone: profile?.phone,
      address: profile?.address_line1,
      city: profile?.city,
      state: profile?.state,
      pincode: profile?.pincode,
    }
  )

  await supabaseAdmin.from('zoho_contact_mapping').upsert(
    { user_id: order.user_id, zoho_contact_id: contactZohoId },
    { onConflict: 'user_id' }
  )

  const items = (order.order_items || []) as { product_id: string; product_name: string; monthly_rent: number; quantity: number }[]
  const lineItems: { item_id: string; name: string; quantity: number; rate: number }[] = []

  for (const oi of items) {
    let zohoItemId = (await supabaseAdmin.from('zoho_product_mapping').select('zoho_item_id').eq('product_id', oi.product_id).single()).data?.zoho_item_id
    if (!zohoItemId) {
      const { data: prod } = await supabaseAdmin.from('products').select('*').eq('id', oi.product_id).single()
      const itemName = prod?.name || oi.product_name
      try {
        if (prod) {
          zohoItemId = await createOrUpdateItem(settings, null, {
            name: prod.name,
            description: prod.description || prod.name,
            rate: prod.price,
            sku: `GHB-${prod.id.slice(0, 8)}`,
          })
          await supabaseAdmin.from('zoho_product_mapping').upsert({ product_id: prod.id, zoho_item_id: zohoItemId }, { onConflict: 'product_id' })
        } else {
          zohoItemId = await createOrUpdateItem(settings, null, {
            name: oi.product_name,
            rate: oi.monthly_rent,
            sku: `GHB-${oi.product_id?.slice?.(0, 8) || 'item'}`,
          })
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (/already exists|duplicate/i.test(msg)) {
          const existingId = await findItemIdByName(settings, itemName)
          if (existingId) {
            zohoItemId = existingId
            await supabaseAdmin.from('zoho_product_mapping').upsert(
              { product_id: oi.product_id, zoho_item_id: existingId },
              { onConflict: 'product_id' }
            )
          } else {
            throw err
          }
        } else {
          throw err
        }
      }
    }
    if (zohoItemId) {
      lineItems.push({ item_id: zohoItemId, name: oi.product_name, quantity: oi.quantity, rate: oi.monthly_rent })
    }
  }

  if (lineItems.length === 0) return null

  const zohoSalesOrderId = await createSalesOrder(settings, {
    customer_id: contactZohoId,
    reference_number: order.order_number || order.id,
    line_items: lineItems,
    notes: `Gharbar rental order ${order.order_number || order.id}. Delivery: ${order.delivery_date || 'TBD'}`,
  })

  await supabaseAdmin.from('zoho_order_mapping').upsert(
    { order_id: orderId, zoho_sales_order_id: zohoSalesOrderId },
    { onConflict: 'order_id' }
  )

  return zohoSalesOrderId
}

async function syncOrderToCrm(orderId: string, settings: ZohoSettings): Promise<string | null> {
  if (!supabaseAdmin) return null
  const { data: existingMapping } = await supabaseAdmin.from('zoho_crm_deal_mapping').select('zoho_crm_deal_id').eq('order_id', orderId).single()
  if (existingMapping?.zoho_crm_deal_id) {
    await updateCrmDealFromOrder(orderId)
    return existingMapping.zoho_crm_deal_id
  }

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .single()
  if (!order) return null

  const { data: profile } = await supabaseAdmin
    .from('user_profiles')
    .select(
      'user_id, full_name, first_name, last_name, customer_id, email, phone, address_line1, address_line2, city, state, pincode, id_type, id_number, college_name, status, gov_id_verified, permanent_address_line1, permanent_address_line2, permanent_city, permanent_state, permanent_pincode, college_id_url, house_rent_agreement_url, father_name, alternate_phone, gov_id_url, selfie_url'
    )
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
    settings,
    (await supabaseAdmin.from('zoho_crm_contact_mapping').select('zoho_crm_contact_id').eq('user_id', order.user_id).single()).data?.zoho_crm_contact_id ?? null,
    {
      userId: profile?.user_id ?? order.user_id,
      name: profile?.full_name || 'Customer',
      firstName: profile?.first_name,
      lastName: profile?.last_name,
      email: profile?.email,
      phone: profile?.phone,
      address: profile?.address_line1,
      city: profile?.city,
      state: profile?.state,
      pincode: profile?.pincode,
      kyc: profile
        ? {
            user_id: profile.user_id,
            customer_id: profile.customer_id,
            phone_whatsapp: formatPhoneForWhatsApp(profile.phone),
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
  const amount = (order.payable_now_total || 0) + (order.pro_rata_total || 0) + totalRent * 2
  const stage = order.kyc_status === 'APPROVED' ? 'Proposal' : order.kyc_status === 'SUBMITTED' ? 'Qualification' : 'Qualification'
  const itemsSummary = items.map((i) => `${i.product_name} × ${i.quantity}`).join(', ')
  const desc = [
    `Order: ${order.order_number || order.id}`,
    `Items: ${itemsSummary}`,
    `Delivery: ${order.delivery_date || 'TBD'} | Status: ${order.delivery_status || 'ON_HOLD'}`,
    `KYC: ${order.kyc_status || 'NOT_STARTED'}${order.kyc_rejection_reason ? ` (${order.kyc_rejection_reason})` : ''}`,
    `Payable now: ₹${order.payable_now_total ?? 0} | Pro-rata: ₹${order.pro_rata_total ?? 0}`,
  ].join('. ')

  const booksSoId = (await supabaseAdmin.from('zoho_order_mapping').select('zoho_sales_order_id').eq('order_id', orderId).single()).data?.zoho_sales_order_id ?? undefined

  const dealId = await createCrmDeal(settings, {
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

  return dealId
}
