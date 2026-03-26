/**
 * Zoho CRM API client
 * Docs: https://www.zoho.com/crm/developer/docs/api/v5/
 * Uses main Zoho token from zoho_settings, or optional CRM-only credentials from env
 * when your main client has no CRM scope (set ZOHO_CRM_CLIENT_ID, ZOHO_CRM_CLIENT_SECRET, ZOHO_CRM_REFRESH_TOKEN).
 */

import { getZohoAccessToken } from './zohoBooks'
import type { ZohoSettings } from './zohoBooks'

const DC_BASE: Record<string, string> = {
  com: 'https://www.zohoapis.com',
  in: 'https://www.zohoapis.in',
  eu: 'https://www.zohoapis.eu',
  'com.au': 'https://www.zohoapis.com.au',
}

const DC_ACCOUNTS: Record<string, string> = {
  com: 'https://accounts.zoho.com',
  in: 'https://accounts.zoho.in',
  eu: 'https://accounts.zoho.eu',
  'com.au': 'https://accounts.zoho.com.au',
}

/** Get access token for CRM: from optional CRM-only env credentials, or main Zoho settings. */
async function getCrmAccessToken(settings: ZohoSettings): Promise<string> {
  const clientId = process.env.ZOHO_CRM_CLIENT_ID?.trim()
  const clientSecret = process.env.ZOHO_CRM_CLIENT_SECRET?.trim()
  const refreshToken = process.env.ZOHO_CRM_REFRESH_TOKEN?.trim()
  // Use CRM datacenter (or main ZOHO_DATACENTER) for token URL so India token is refreshed at accounts.zoho.in
  const dc = process.env.ZOHO_CRM_DATACENTER || process.env.ZOHO_DATACENTER || settings?.datacenter || 'com'
  const base = DC_ACCOUNTS[dc] || DC_ACCOUNTS.com

  if (clientId && clientSecret && refreshToken) {
    const url = `${base}/oauth/v2/token`
    const params = new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    })
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.error) {
      const msg = data.error || data.message || 'CRM token refresh failed'
      const details = data.description || data.details || (data.error ? `Zoho response: ${JSON.stringify(data)}` : '')
      console.error('[Zoho CRM] Token refresh failed:', msg, details || '')
      throw new Error(details ? `${msg}: ${details}` : msg)
    }
    return data.access_token
  }

  return getZohoAccessToken(settings)
}

async function crmApi<T>(params: {
  settings: ZohoSettings
  path: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  body?: object
}): Promise<T> {
  const { settings, path, method = 'GET', body } = params
  const dc = settings.datacenter || 'com'
  const base = DC_BASE[dc] || DC_BASE.com
  const accessToken = await getCrmAccessToken(settings)

  const url = `${base}/crm/v5${path}`
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  let data: Record<string, unknown> = {}
  try {
    data = (await res.json()) as Record<string, unknown>
  } catch {
    if (!res.ok) throw new Error(`Zoho CRM API: ${res.status} ${res.statusText}`)
    return {} as T
  }
  if (!res.ok) {
    const msg =
      (data?.message as string) ||
      (typeof (data?.message as { value?: string })?.value === 'string' ? (data?.message as { value: string }).value : null) ||
      (data?.code as string) ||
      (data?.details as string) ||
      res.statusText ||
      (data?.error as string)
    const extra = msg ? '' : ` (${JSON.stringify(data).slice(0, 200)})`
    throw new Error(msg ? `Zoho CRM API: ${msg}` : `Zoho CRM API error${extra}`)
  }
  return data as T
}

/** Format phone for WhatsApp (e.g. 91XXXXXXXXXX for India). Default country code 91. */
export function formatPhoneForWhatsApp(phone: string | null | undefined, countryCode = '91'): string {
  if (!phone?.trim()) return ''
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `${countryCode}${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return digits
  if (digits.length >= 10) return digits
  return `${countryCode}${digits}`
}

/**
 * Full KYC/contact fields to sync to Contact module.
 * Standard Contact: First_Name, Last_Name, Email, Phone, Mailing_*.
 * Custom (create in Zoho): User_ID, Phone_WhatsApp, Alt_Number/Alt_Phone, College, Father_Name,
 * Shipping_Address, Permanent_Address (and optional compound: *_Street, *_City, *_State, *_Code, *_Country),
 * Govt_ID_URL, College_ID_URL, House_Rent_Agreement_URL, Selfie_URL, KYC_Status, ID_Type, ID_Number, Gov_ID_Verified
 */
export type CrmContactKycFields = {
  user_id?: string
  /** GBRU-mmyy-xxxx display ID; when set, synced to CRM User_ID */
  customer_id?: string
  phone_whatsapp?: string
  alt_number?: string
  college_name?: string
  father_name?: string
  shipping_address?: string
  permanent_address?: string
  shipping_street?: string
  shipping_city?: string
  shipping_state?: string
  shipping_zip?: string
  shipping_country?: string
  permanent_street?: string
  permanent_city?: string
  permanent_state?: string
  permanent_zip?: string
  permanent_country?: string
  govt_id_url?: string
  college_id_url?: string
  house_rent_agreement_url?: string
  selfie_url?: string
  kyc_status?: string
  id_type?: string
  id_number?: string
  gov_id_verified?: boolean
}

export function buildKycDescription(kyc: CrmContactKycFields): string {
  const parts: string[] = ['KYC:']
  if (kyc.id_type) parts.push(`ID Type: ${kyc.id_type}`)
  if (kyc.id_number) parts.push(`ID: ${kyc.id_number}`)
  if (kyc.college_name) parts.push(`College: ${kyc.college_name}`)
  if (kyc.kyc_status) parts.push(`Status: ${kyc.kyc_status}`)
  if (kyc.gov_id_verified != null) parts.push(`Gov verified: ${kyc.gov_id_verified}`)
  if (kyc.permanent_address) parts.push(`Permanent: ${kyc.permanent_address}`)
  return parts.join(' | ')
}

/**
 * Map website KYC status to Zoho CRM picklist values.
 * Website: pending | verified | rejected.
 * Zoho (your picklist): Pending | Approve | Reject.
 */
export function mapKycStatusForZoho(status: string | null | undefined): string | undefined {
  if (!status) return undefined
  const s = status.toLowerCase()
  if (s === 'verified') return 'Approve'
  if (s === 'rejected') return 'Reject'
  if (s === 'pending') return 'Pending'
  return status
}

/** Build Contact payload: Description + all custom fields (API names). See docs/ZOHO_CRM_CUSTOMIZATION.md. */
export function buildContactKycFields(kyc: CrmContactKycFields): Record<string, unknown> {
  const out: Record<string, unknown> = { Description: buildKycDescription(kyc) }
  if (kyc.user_id != null) out['User_ID'] = kyc.user_id
  const altVal = kyc.alt_number ?? undefined
  if (altVal != null) {
    out['Alt_Number'] = altVal
    out['Alt_Phone'] = altVal
  }
  if (kyc.college_name != null) out['College'] = kyc.college_name
  if (kyc.father_name != null) out['Father_Name'] = kyc.father_name
  // Delivery address (app) → Shipping Address (CRM). Permanent address (app) → Permanent Address (CRM).
  if (kyc.shipping_address != null) out['Shipping_Address'] = kyc.shipping_address
  if (kyc.permanent_address != null) out['Permanent_Address'] = kyc.permanent_address
  const isUrl = (v: string) => typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://'))
  if (kyc.govt_id_url != null && isUrl(kyc.govt_id_url)) out['Govt_ID'] = kyc.govt_id_url
  if (kyc.college_id_url != null && isUrl(kyc.college_id_url)) out['College_ID'] = kyc.college_id_url
  if (kyc.house_rent_agreement_url != null && isUrl(kyc.house_rent_agreement_url)) out['House_Rent_Agreement'] = kyc.house_rent_agreement_url
  if (kyc.selfie_url != null && isUrl(kyc.selfie_url)) out['Photo'] = kyc.selfie_url
  const zohoKycStatus = mapKycStatusForZoho(kyc.kyc_status)
  if (zohoKycStatus != null) out['KYC_Status'] = zohoKycStatus
  if (kyc.id_type != null) out['ID_Type'] = kyc.id_type
  if (kyc.id_number != null) out['ID_Number'] = kyc.id_number
  if (kyc.gov_id_verified != null) out['Gov_ID_Verified'] = kyc.gov_id_verified
  return out
}

/** Create or get CRM Contact, with KYC in Description + optional custom fields */
export async function createOrGetCrmContact(
  settings: ZohoSettings,
  existingCrmId: string | null,
  contact: {
    userId?: string
    name: string
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
    address?: string
    city?: string
    state?: string
    pincode?: string
    kyc?: CrmContactKycFields
  }
): Promise<string> {
  const nameParts = (contact.name || 'Customer').trim().split(/\s+/)
  const firstName = contact.firstName ?? (nameParts[0] || 'Customer')
  const lastName = contact.lastName ?? (nameParts.slice(1).join(' ') || firstName)

  const phoneForZoho = contact.phone ? formatPhoneForWhatsApp(contact.phone) : contact.phone
  const baseFields: Record<string, unknown> = {
    First_Name: firstName,
    Last_Name: lastName,
    Email: contact.email || undefined,
    Phone: phoneForZoho || undefined,
    Mailing_Street: contact.address || undefined,
    Mailing_City: contact.city || undefined,
    Mailing_State: contact.state || undefined,
    Mailing_Zip: contact.pincode || undefined,
  }

  if (contact.kyc) {
    const kycWithWhatsApp = {
      ...contact.kyc,
      user_id: contact.kyc.customer_id ?? contact.kyc.user_id ?? contact.userId,
      phone_whatsapp: contact.kyc.phone_whatsapp || (contact.phone ? formatPhoneForWhatsApp(contact.phone) : undefined),
    }
    Object.assign(baseFields, buildContactKycFields(kycWithWhatsApp))
  }

  const cleanFields = Object.fromEntries(Object.entries(baseFields).filter(([, v]) => v !== undefined))

  if (existingCrmId) {
    await updateCrmContact(settings, existingCrmId, cleanFields)
    return existingCrmId
  }

  const res = await crmApi<{ data: { details: { id: string } }[] }>({
    settings,
    path: '/Contacts',
    method: 'POST',
    body: { data: [cleanFields] },
  })
  return res.data?.[0]?.details?.id ?? ''
}

/**
 * Update CRM Contact (for KYC updates).
 * Pass only fields you want to update.
 */
/** Zoho CRM v5 requires PUT (not PATCH) to update a record. */
export async function updateCrmContact(
  settings: ZohoSettings,
  contactId: string,
  updates: Record<string, unknown>
): Promise<void> {
  await crmApi({
    settings,
    path: `/Contacts/${contactId}`,
    method: 'PUT',
    body: { data: [{ id: contactId, ...updates }] },
  })
}

/** Create CRM Deal from order */
export async function createCrmDeal(
  settings: ZohoSettings,
  params: {
    dealName: string
    contactId: string
    amount?: number
    stage?: string
    description?: string
    customFields?: Record<string, unknown>
  }
): Promise<string> {
  const custom = params.customFields
    ? Object.fromEntries(Object.entries(params.customFields).filter(([, v]) => v !== undefined))
    : {}
  const body = {
    data: [
      {
        Deal_Name: params.dealName,
        Contact_Name: params.contactId ? { id: params.contactId } : undefined,
        Amount: params.amount ?? 0,
        Stage: params.stage ?? 'Qualification',
        Description: params.description,
        ...custom,
      },
    ],
  }

  const res = await crmApi<{ data: { details: { id: string } }[] }>({
    settings,
    path: '/Deals',
    method: 'POST',
    body,
  })
  return res.data?.[0]?.details?.id ?? ''
}

/** Fetch a Deal by ID (for webhook processing) */
export async function getCrmDeal(
  settings: ZohoSettings,
  dealId: string,
  fields: string[] = ['Stage']
): Promise<{ Stage?: string; [key: string]: unknown } | null> {
  const res = await crmApi<{ data: { Stage?: string; [key: string]: unknown }[] }>({
    settings,
    path: `/Deals/${dealId}?fields=${fields.join(',')}`,
  })
  return res.data?.[0] ?? null
}

/** Fetch a Contact by ID (for webhook: read KYC_Status from Zoho) */
export async function getCrmContact(
  settings: ZohoSettings,
  contactId: string,
  fields: string[] = ['KYC_Status']
): Promise<{ KYC_Status?: string; [key: string]: unknown } | null> {
  const res = await crmApi<{ data: { KYC_Status?: string; [key: string]: unknown }[] }>({
    settings,
    path: `/Contacts/${contactId}?fields=${fields.join(',')}`,
  })
  return res.data?.[0] ?? null
}

/** Update CRM Deal stage */
export async function updateCrmDealStage(
  settings: ZohoSettings,
  dealId: string,
  stage: string
): Promise<void> {
  await crmApi({
    settings,
    path: `/Deals/${dealId}`,
    method: 'PATCH',
    body: {
      data: [{ id: dealId, Stage: stage }],
    },
  })
}

/** Order/deal fields for CRM Deal (custom fields must exist in Zoho Deals module) */
export type CrmDealOrderFields = {
  order_number?: string
  delivery_date?: string
  kyc_status?: string
  delivery_status?: string
  items_summary?: string
  pro_rata_total?: number
  payable_now_total?: number
  kyc_rejection_reason?: string
  zoho_books_sales_order_id?: string
  /** Advance payment invoice (Security Deposit + Delivery Fee) */
  zoho_books_invoice_1_id?: string
  /** Pro-rata rent invoice (created at delivery) */
  zoho_books_invoice_2_id?: string
}

/** Update CRM Deal with order details */
export async function updateCrmDeal(
  settings: ZohoSettings,
  dealId: string,
  updates: { Stage?: string } & Partial<CrmDealOrderFields>
): Promise<void> {
  const body: Record<string, unknown> = { id: dealId }
  if (updates.Stage != null) body.Stage = updates.Stage
  if (updates.order_number != null) body.Order_Number = updates.order_number
  if (updates.delivery_date != null) body.Delivery_Date = updates.delivery_date
  if (updates.kyc_status != null) body.KYC_Status = updates.kyc_status
  if (updates.delivery_status != null) body.Delivery_Status = updates.delivery_status
  if (updates.items_summary != null) body.Items_Summary = updates.items_summary
  if (updates.pro_rata_total != null) body.Pro_Rata_Total = updates.pro_rata_total
  if (updates.payable_now_total != null) body.Payable_Now_Total = updates.payable_now_total
  if (updates.kyc_rejection_reason != null) body.KYC_Rejection_Reason = updates.kyc_rejection_reason
  if (updates.zoho_books_sales_order_id != null) body.Zoho_Books_Sales_Order_ID = updates.zoho_books_sales_order_id
  if (updates.zoho_books_invoice_1_id != null) body.Zoho_Books_Invoice_1_ID = updates.zoho_books_invoice_1_id
  if (updates.zoho_books_invoice_2_id != null) body.Zoho_Books_Invoice_2_ID = updates.zoho_books_invoice_2_id
  await crmApi({
    settings,
    path: `/Deals/${dealId}`,
    method: 'PATCH',
    body: { data: [body] },
  })
}
