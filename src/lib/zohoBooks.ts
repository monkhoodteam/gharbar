/**
 * Zoho Books API client
 * Docs: https://www.zoho.com/books/api/v3/
 */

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

export interface ZohoSettings {
  refresh_token: string
  organization_id: string
  access_token?: string | null
  access_token_expires_at?: string | null
  datacenter: string
}

export async function getZohoAccessToken(settings: ZohoSettings): Promise<string> {
  const dc = settings.datacenter || 'com'
  const base = DC_ACCOUNTS[dc] || DC_ACCOUNTS.com
  const clientId = process.env.ZOHO_CLIENT_ID
  const clientSecret = process.env.ZOHO_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error('ZOHO_CLIENT_ID and ZOHO_CLIENT_SECRET required')
  }

  const url = `${base}/oauth/v2/token`
  const params = new URLSearchParams({
    refresh_token: settings.refresh_token,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
  })

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  })

  const data = await res.json()
  if (!res.ok || data.error) {
    throw new Error(data.error || data.message || 'Zoho token refresh failed')
  }

  return data.access_token
}

export async function zohoApi<T>(params: {
  settings: ZohoSettings
  path: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: object
}): Promise<T> {
  const { settings, path, method = 'GET', body } = params
  const dc = settings.datacenter || 'com'
  const base = DC_BASE[dc] || DC_BASE.com
  const orgId = settings.organization_id

  let accessToken = settings.access_token
  const expiresAt = settings.access_token_expires_at
  const now = new Date()
  const isExpired = !expiresAt || new Date(expiresAt).getTime() - now.getTime() < 5 * 60 * 1000

  if (!accessToken || isExpired) {
    accessToken = await getZohoAccessToken(settings)
  }

  const sep = path.includes('?') ? '&' : '?'
  const url = `${base}/books/v3${path}${sep}organization_id=${orgId}`
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const data = await res.json()
  if (!res.ok) {
    const msg = data?.message || data?.code || res.statusText
    throw new Error(`Zoho API: ${msg}`)
  }

  return data as T
}

/** Create or get Zoho contact */
export async function createOrGetContact(
  settings: ZohoSettings,
  existingZohoId: string | null,
  contact: { name: string; email?: string; phone?: string; address?: string; city?: string; state?: string; pincode?: string }
): Promise<string> {
  if (existingZohoId) {
    return existingZohoId
  }

  const body = {
    contact_name: contact.name,
    email: contact.email || undefined,
    phone: contact.phone || undefined,
    billing_address: contact.address
      ? {
          address: contact.address,
          city: contact.city || '',
          state: contact.state || '',
          zip: contact.pincode || '',
        }
      : undefined,
  }

  const res = await zohoApi<{ contact: { contact_id: string } }>({
    settings,
    path: '/contacts',
    method: 'POST',
    body,
  })
  return res.contact.contact_id
}

/** List Zoho Books items (paginated). Used to find existing item by name when create fails with "already exists". */
export async function listItems(
  settings: ZohoSettings,
  page = 1
): Promise<{ items: { item_id: string; name: string }[]; page: number; has_more: boolean }> {
  const res = await zohoApi<{ items: { item_id: string; name: string }[]; page: number; per_page: number }>({
    settings,
    path: `/items?page=${page}&per_page=200`,
  })
  const items = Array.isArray(res.items) ? res.items : []
  const hasMore = items.length >= 200
  return { items, page, has_more: hasMore }
}

/** Find Zoho Books item_id by name (case-insensitive match). Searches up to 10 pages. */
export async function findItemIdByName(settings: ZohoSettings, name: string): Promise<string | null> {
  const normalized = (name || '').trim().toLowerCase()
  if (!normalized) return null
  let page = 1
  for (let i = 0; i < 10; i++) {
    const { items, has_more } = await listItems(settings, page)
    for (const item of items) {
      if ((item.name || '').trim().toLowerCase() === normalized) return item.item_id
    }
    if (!has_more) break
    page++
  }
  return null
}

/** Create or update Zoho Item (product) */
export async function createOrUpdateItem(
  settings: ZohoSettings,
  existingZohoId: string | null,
  item: { name: string; description?: string; rate: number; sku?: string }
): Promise<string> {
  const body = {
    name: item.name,
    description: item.description || item.name,
    rate: item.rate,
    sku: item.sku || undefined,
  }

  if (existingZohoId) {
    await zohoApi({
      settings,
      path: `/items/${existingZohoId}`,
      method: 'PUT',
      body,
    })
    return existingZohoId
  }

  const res = await zohoApi<{ item: { item_id: string } }>({
    settings,
    path: '/items',
    method: 'POST',
    body,
  })
  return res.item.item_id
}

/** Create Zoho Sales Order */
export async function createSalesOrder(
  settings: ZohoSettings,
  params: {
    customer_id: string
    reference_number?: string
    line_items: { item_id: string; name: string; quantity: number; rate: number }[]
    notes?: string
  }
): Promise<string> {
  const body = {
    customer_id: params.customer_id,
    reference_number: params.reference_number || undefined,
    line_items: params.line_items.map((li) => ({
      item_id: li.item_id,
      name: li.name,
      quantity: li.quantity,
      rate: li.rate,
    })),
    notes: params.notes || undefined,
  }

  const res = await zohoApi<{ salesorder: { salesorder_id: string } }>({
    settings,
    path: '/salesorders',
    method: 'POST',
    body,
  })
  return res.salesorder.salesorder_id
}

/** Get invoice by ID (for webhook processing) */
export async function getInvoice(
  settings: ZohoSettings,
  invoiceId: string
): Promise<{
  invoice_id?: string
  salesorder_id?: string
  reference_number?: string
  status?: string
} | null> {
  const res = await zohoApi<{ invoice: { invoice_id?: string; salesorder_id?: string; reference_number?: string; status?: string } }>({
    settings,
    path: `/invoices/${invoiceId}`,
  })
  return res.invoice ?? null
}

/** Create instant invoice from Sales Order (Books API) – includes all SO line items */
export async function createInvoiceFromSalesOrder(
  settings: ZohoSettings,
  salesOrderId: string
): Promise<string> {
  const res = await zohoApi<{ invoice: { invoice_id: string } }>({
    settings,
    path: '/invoices',
    method: 'POST',
    body: { salesorder_id: salesOrderId },
  })
  return res.invoice?.invoice_id ?? ''
}

/** Line item for createInvoice (use item_id or name+rate+quantity) */
export type InvoiceLineItem = {
  item_id: string
  name: string
  quantity: number
  rate: number
  /** Zoho Books: set to 0 or omit for non-taxable (e.g. Security Deposit) */
  tax_id?: string
}

/** Create invoice with line items (no Sales Order). Use for advance Invoice #1 or pro-rata Invoice #2. */
export async function createInvoice(
  settings: ZohoSettings,
  params: {
    customer_id: string
    line_items: InvoiceLineItem[]
    reference_number?: string
    date?: string
    due_date?: string
    notes?: string
  }
): Promise<string> {
  const body = {
    customer_id: params.customer_id,
    reference_number: params.reference_number || undefined,
    date: params.date || new Date().toISOString().slice(0, 10),
    due_date: params.due_date || params.date || new Date().toISOString().slice(0, 10),
    notes: params.notes || undefined,
    line_items: params.line_items.map((li) => ({
      item_id: li.item_id,
      name: li.name,
      quantity: Number(li.quantity),
      rate: Number(li.rate),
      ...(li.tax_id != null ? { tax_id: li.tax_id } : {}),
    })),
  }
  const res = await zohoApi<{ invoice: { invoice_id: string } }>({
    settings,
    path: '/invoices',
    method: 'POST',
    body,
  })
  return res.invoice?.invoice_id ?? ''
}

/** Get Sales Order by ID (for status check / audit) */
export async function getSalesOrder(
  settings: ZohoSettings,
  salesOrderId: string
): Promise<{ salesorder_id: string; status?: string } | null> {
  const res = await zohoApi<{ salesorder: { salesorder_id: string; status?: string } }>({
    settings,
    path: `/salesorders/${salesOrderId}`,
  })
  return res.salesorder ?? null
}

/** Mark Sales Order as confirmed (Books). Call in try/catch – endpoint may vary by org. */
export async function confirmSalesOrder(settings: ZohoSettings, salesOrderId: string): Promise<void> {
  await zohoApi({
    settings,
    path: `/salesorders/${salesOrderId}/approve`,
    method: 'POST',
  })
}

/** Create customer payment (record payment against invoice in Books) */
export async function createCustomerPayment(
  settings: ZohoSettings,
  params: {
    customer_id: string
    invoices: { invoice_id: string; amount: number }[]
    amount: number
    payment_mode?: string
    reference_number?: string
    date?: string
  }
): Promise<string> {
  const body = {
    customer_id: params.customer_id,
    payment_mode: params.payment_mode || 'Other',
    amount: params.amount,
    date: params.date || new Date().toISOString().slice(0, 10),
    reference_number: params.reference_number || undefined,
    invoices: params.invoices.map((i) => ({
      invoice_id: i.invoice_id,
      amount: i.amount,
    })),
  }
  const res = await zohoApi<{ payment: { payment_id: string } }>({
    settings,
    path: '/customerpayments',
    method: 'POST',
    body,
  })
  return res.payment?.payment_id ?? ''
}

/** OAuth: Build authorization URL. Set ZOHO_CRM_ENABLED=false if your client (e.g. server-based) has no CRM scope. */
export function getZohoAuthUrl(datacenter: string = 'com'): string {
  const base = DC_ACCOUNTS[datacenter] || DC_ACCOUNTS.com
  const clientId = process.env.ZOHO_CLIENT_ID
  const redirectUri = process.env.ZOHO_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/admin/zoho/callback`

  if (!clientId) throw new Error('ZOHO_CLIENT_ID required')

  const crmEnabled = process.env.ZOHO_CRM_ENABLED !== 'false'
  const scope = crmEnabled
    ? 'ZohoBooks.fullaccess.all,ZohoInventory.fullaccess.all,ZohoCRM.modules.ALL'
    : 'ZohoBooks.fullaccess.all,ZohoInventory.fullaccess.all'

  const params = new URLSearchParams({
    scope,
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    access_type: 'offline',
    prompt: 'consent',
    state: datacenter,
  })

  return `${base}/oauth/v2/auth?${params.toString()}`
}
