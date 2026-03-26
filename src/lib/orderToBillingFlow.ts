/**
 * Order-to-billing flow: advance payment (Steps 1–3) and delivery pro-rata (Step 4).
 * Uses User_ID (GBRU-mmyy-xxxx) as primary reference across Zoho CRM and Zoho Books.
 * All monetary values are numbers; Zoho API field names are exact.
 */

import { supabaseAdmin } from '@/lib/supabaseAdmin'
import {
  createOrGetContact,
  createOrUpdateItem,
  createSalesOrder,
  createInvoice,
  createCustomerPayment,
  confirmSalesOrder,
  findItemIdByName,
  type ZohoSettings,
  type InvoiceLineItem,
} from '@/lib/zohoBooks'
import {
  createOrGetCrmContact,
  createCrmDeal,
  updateCrmDeal,
  buildContactKycFields,
  formatPhoneForWhatsApp,
} from '@/lib/zohoCrm'

const STAGE_ADVANCE_PAID = 'Advance Paid'
const STAGE_DELIVERED_RENT_DUE = 'Delivered – Rent Due'

/** Standard Zoho Books item names for rental flow */
const ITEM_SECURITY_DEPOSIT = 'Security Deposit'
const ITEM_DELIVERY_FEE = 'Delivery Fee'
const ITEM_MONTHLY_RENT = 'Monthly Rent (Reference)'
const ITEM_PRO_RATA_RENT = 'Pro-rata Monthly Rent'

export type AdvancePaymentFlowInput = {
  orderId: string
}

export type AdvancePaymentFlowResult = {
  crmContactId: string
  crmDealId: string
  zohoBooksSalesOrderId: string
  invoice1Id: string
  invoice2Id?: never
}

export type DeliveryFlowResult = {
  crmDealId: string
  invoice2Id: string
}

/** Get or create a Zoho Books item by name and rate (for standard rental line items). */
async function getOrCreateBooksItem(
  settings: ZohoSettings,
  name: string,
  rate: number,
  skuPrefix: string
): Promise<string> {
  let itemId = await findItemIdByName(settings, name)
  if (itemId) return itemId
  itemId = await createOrUpdateItem(settings, null, {
    name,
    description: name,
    rate,
    sku: `${skuPrefix}-${name.replace(/\s+/g, '-').slice(0, 20)}`,
  })
  return itemId
}

/**
 * Step 1–3: On successful advance payment.
 * Creates/updates CRM Contact (by User_ID), Deal (Stage = Advance Paid), one Books Sales Order
 * (Security Deposit + Delivery Fee + Monthly Rent), Invoice #1 (Security Deposit + Delivery Fee only),
 * marks Invoice #1 as PAID, stores Invoice #1 ID on Deal.
 */
export async function runAdvancePaymentFlow(
  input: AdvancePaymentFlowInput
): Promise<AdvancePaymentFlowResult> {
  if (!supabaseAdmin) throw new Error('Supabase admin not configured')

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) throw new Error('Zoho not connected')
  const s = settings as ZohoSettings

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select(
      'id, user_id, order_number, security_deposit, delivery_charge, delivery_gst, total_monthly_rent, payable_now_total, pro_rata_total, delivery_date'
    )
    .eq('id', input.orderId)
    .single()
  if (!order) throw new Error(`Order not found: ${input.orderId}`)

  const { data: profile } = await supabaseAdmin
    .from('user_profiles')
    .select(
      'user_id, customer_id, full_name, first_name, last_name, email, phone, address_line1, address_line2, city, state, pincode'
    )
    .eq('user_id', order.user_id)
    .single()
  const user_id = profile?.customer_id ?? order.user_id // User_ID (GBRU-...)
  const shippingAddr = profile
    ? [profile.address_line1, profile.address_line2, profile.city, profile.state, profile.pincode].filter(Boolean).join(', ')
    : undefined

  // —— Step 1: CRM Contact (create or update by User_ID) ——
  const existingCrmId = (
    await supabaseAdmin.from('zoho_crm_contact_mapping').select('zoho_crm_contact_id').eq('user_id', order.user_id).single()
  ).data?.zoho_crm_contact_id ?? null

  const contactCrmId = await createOrGetCrmContact(s, existingCrmId, {
    userId: user_id,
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
          user_id: user_id,
          customer_id: profile.customer_id,
          phone_whatsapp: formatPhoneForWhatsApp(profile.phone),
          shipping_address: shippingAddr,
        }
      : undefined,
  })
  await supabaseAdmin.from('zoho_crm_contact_mapping').upsert(
    { user_id: order.user_id, zoho_crm_contact_id: contactCrmId },
    { onConflict: 'user_id' }
  )

  // —— Step 1 (cont.): CRM Deal ———
  const dealAmount =
    Number(order.security_deposit) + Number(order.delivery_charge) + Number(order.total_monthly_rent)
  const itemsSummary = `Advance: Deposit + Delivery. Monthly rent: ₹${order.total_monthly_rent}.`
  const existingDealId = (
    await supabaseAdmin.from('zoho_crm_deal_mapping').select('zoho_crm_deal_id').eq('order_id', input.orderId).single()
  ).data?.zoho_crm_deal_id

  let dealId: string
  if (existingDealId) {
    await updateCrmDeal(s, existingDealId, {
      Stage: STAGE_ADVANCE_PAID,
      order_number: order.order_number || order.id,
      delivery_date: order.delivery_date,
      payable_now_total: order.payable_now_total ?? undefined,
      pro_rata_total: order.pro_rata_total ?? undefined,
    })
    dealId = existingDealId
  } else {
    dealId = await createCrmDeal(s, {
      dealName: `Rental Order ${order.order_number || order.id}`,
      contactId: contactCrmId,
      amount: dealAmount,
      stage: STAGE_ADVANCE_PAID,
      description: `Order ${order.order_number || order.id}. ${itemsSummary} Delivery: ${order.delivery_date}.`,
      customFields: {
        Order_Number: order.order_number || order.id,
        Delivery_Date: order.delivery_date,
        Items_Summary: itemsSummary,
        Payable_Now_Total: order.payable_now_total ?? undefined,
        Pro_Rata_Total: order.pro_rata_total ?? undefined,
      },
    })
    await supabaseAdmin.from('zoho_crm_deal_mapping').upsert(
      { order_id: input.orderId, zoho_crm_deal_id: dealId },
      { onConflict: 'order_id' }
    )
  }

  // —— Step 2: Zoho Books – Sales Order (Security Deposit + Delivery Fee + Monthly Rent) ——
  const booksContactId = (
    await supabaseAdmin.from('zoho_contact_mapping').select('zoho_contact_id').eq('user_id', order.user_id).single()
  ).data?.zoho_contact_id

  const booksCustomerId =
    booksContactId ||
    (await createOrGetContact(
      s,
      null,
      {
        name: profile?.full_name || 'Customer',
        email: profile?.email,
        phone: profile?.phone,
        address: profile?.address_line1,
        city: profile?.city,
        state: profile?.state,
        pincode: profile?.pincode,
      }
    ))
  if (!booksContactId) {
    await supabaseAdmin.from('zoho_contact_mapping').upsert(
      { user_id: order.user_id, zoho_contact_id: booksCustomerId },
      { onConflict: 'user_id' }
    )
  }

  const secDep = Number(order.security_deposit)
  const delFee = Number(order.delivery_charge)
  const monthlyRent = Number(order.total_monthly_rent)

  const itemSec = await getOrCreateBooksItem(s, ITEM_SECURITY_DEPOSIT, secDep, 'GHB')
  const itemDel = await getOrCreateBooksItem(s, ITEM_DELIVERY_FEE, delFee, 'GHB')
  const itemRent = await getOrCreateBooksItem(s, ITEM_MONTHLY_RENT, monthlyRent, 'GHB')

  const soLineItems = [
    { item_id: itemSec, name: ITEM_SECURITY_DEPOSIT, quantity: 1, rate: secDep },
    { item_id: itemDel, name: ITEM_DELIVERY_FEE, quantity: 1, rate: delFee },
    { item_id: itemRent, name: ITEM_MONTHLY_RENT, quantity: 1, rate: monthlyRent },
  ]
  const salesOrderId = await createSalesOrder(s, {
    customer_id: booksCustomerId,
    reference_number: order.order_number || order.id,
    line_items: soLineItems,
    notes: `Gharbar rental order ${order.order_number || order.id}. Advance paid. Delivery: ${order.delivery_date}.`,
  })
  try {
    await confirmSalesOrder(s, salesOrderId)
  } catch (e) {
    console.warn('Zoho Books Sales Order confirm failed (non-blocking):', e)
  }
  await supabaseAdmin.from('zoho_order_mapping').upsert(
    { order_id: input.orderId, zoho_sales_order_id: salesOrderId },
    { onConflict: 'order_id' }
  )
  await updateCrmDeal(s, dealId, { zoho_books_sales_order_id: salesOrderId })

  // —— Step 3: Invoice #1 (Security Deposit + Delivery Fee only), mark PAID, store on Deal ——
  const advanceTotal = secDep + delFee
  const inv1LineItems: InvoiceLineItem[] = [
    { item_id: itemSec, name: ITEM_SECURITY_DEPOSIT, quantity: 1, rate: secDep },
    { item_id: itemDel, name: ITEM_DELIVERY_FEE, quantity: 1, rate: delFee },
  ]
  const invoice1Id = await createInvoice(s, {
    customer_id: booksCustomerId,
    line_items: inv1LineItems,
    reference_number: `Advance-${order.order_number || order.id}`,
    notes: `Advance payment (Security Deposit + Delivery Fee). Order ${order.order_number || order.id}.`,
  })
  await createCustomerPayment(s, {
    customer_id: booksCustomerId,
    amount: advanceTotal,
    invoices: [{ invoice_id: invoice1Id, amount: advanceTotal }],
    payment_mode: 'Other',
    reference_number: `Advance-${order.order_number || order.id}`,
  })
  await updateCrmDeal(s, dealId, { zoho_books_invoice_1_id: invoice1Id })

  console.info('[orderToBilling] Advance flow IDs', {
    orderId: input.orderId,
    crmContactId: contactCrmId,
    crmDealId: dealId,
    zohoBooksSalesOrderId: salesOrderId,
    invoice1Id,
  })

  return {
    crmContactId: contactCrmId,
    crmDealId: dealId,
    zohoBooksSalesOrderId: salesOrderId,
    invoice1Id,
  }
}

/**
 * Step 4: On delivery confirmation.
 * Computes pro-rata rent, creates Invoice #2 (pro-rata only), updates Deal to "Delivered – Rent Due".
 * Rolls back CRM Deal stage if Books invoice creation fails.
 */
export async function runDeliveryRentFlow(
  orderId: string,
  deliveryDate?: string
): Promise<DeliveryFlowResult> {
  if (!supabaseAdmin) throw new Error('Supabase admin not configured')

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) throw new Error('Zoho not connected')
  const s = settings as ZohoSettings

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('id, user_id, order_number, total_monthly_rent, delivery_date')
    .eq('id', orderId)
    .single()
  if (!order) throw new Error(`Order not found: ${orderId}`)

  const deliveryDateStr = (deliveryDate || order.delivery_date).slice(0, 10)
  const monthlyRent = Number(order.total_monthly_rent)

  const year = new Date(deliveryDateStr).getFullYear()
  const month = new Date(deliveryDateStr).getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const deliveryDay = new Date(deliveryDateStr).getDate()
  const remainingDays = daysInMonth - deliveryDay + 1
  const proRataRent = (monthlyRent / daysInMonth) * remainingDays

  const { data: orderMapping } = await supabaseAdmin
    .from('zoho_order_mapping')
    .select('zoho_invoice_2_id')
    .eq('order_id', orderId)
    .single()
  if (orderMapping?.zoho_invoice_2_id) {
    const { data: dealMapping } = await supabaseAdmin
      .from('zoho_crm_deal_mapping')
      .select('zoho_crm_deal_id')
      .eq('order_id', orderId)
      .single()
    return {
      crmDealId: dealMapping?.zoho_crm_deal_id ?? '',
      invoice2Id: orderMapping.zoho_invoice_2_id,
    }
  }

  const { data: mapping } = await supabaseAdmin
    .from('zoho_crm_deal_mapping')
    .select('zoho_crm_deal_id')
    .eq('order_id', orderId)
    .single()
  if (!mapping?.zoho_crm_deal_id) throw new Error(`No CRM Deal linked for order: ${orderId}`)
  const dealId = mapping.zoho_crm_deal_id

  const booksContactId = (
    await supabaseAdmin.from('zoho_contact_mapping').select('zoho_contact_id').eq('user_id', order.user_id).single()
  ).data?.zoho_contact_id
  if (!booksContactId) throw new Error(`No Zoho Books contact for order: ${orderId}`)

  const previousStage = STAGE_ADVANCE_PAID
  const proRataAmount = Math.round(proRataRent)
  let invoice2Id: string
  try {
    const itemProRata = await getOrCreateBooksItem(s, ITEM_PRO_RATA_RENT, 1, 'GHB')
    invoice2Id = await createInvoice(s, {
      customer_id: booksContactId,
      line_items: [
        {
          item_id: itemProRata,
          name: ITEM_PRO_RATA_RENT,
          quantity: proRataAmount,
          rate: 1,
        },
      ],
      reference_number: `ProRata-${order.order_number || order.id}`,
      date: deliveryDateStr,
      due_date: deliveryDateStr,
      notes: `Pro-rata rent from delivery (${deliveryDateStr}). Order ${order.order_number || order.id}.`,
    })
  } catch (booksError) {
    console.error('[orderToBilling] Books Invoice #2 failed – not updating CRM Deal stage', booksError)
    throw booksError
  }

  try {
    await updateCrmDeal(s, dealId, {
      Stage: STAGE_DELIVERED_RENT_DUE,
      zoho_books_invoice_2_id: invoice2Id,
    })
  } catch (crmError) {
    console.error('[orderToBilling] CRM Deal update failed after creating Invoice #2 – rollback: revert stage', crmError)
    try {
      await updateCrmDeal(s, dealId, { Stage: previousStage })
    } catch (rollbackErr) {
      console.error('[orderToBilling] Rollback failed', rollbackErr)
    }
    throw crmError
  }

  await supabaseAdmin
    .from('zoho_order_mapping')
    .update({ zoho_invoice_2_id: invoice2Id })
    .eq('order_id', orderId)

  console.info('[orderToBilling] Delivery flow IDs', { orderId, crmDealId: dealId, invoice2Id })

  return { crmDealId: dealId, invoice2Id }
}
