/**
 * Zoho Inventory API client
 * Docs: https://www.zoho.com/inventory/api/v1/
 * Uses same OAuth as Zoho Books - token must include ZohoInventory scope
 */

import { getZohoAccessToken } from './zohoBooks'
import type { ZohoSettings } from './zohoBooks'

const DC_BASE: Record<string, string> = {
  com: 'https://www.zohoapis.com',
  in: 'https://www.zohoapis.in',
  eu: 'https://www.zohoapis.eu',
  'com.au': 'https://www.zohoapis.com.au',
}

// Image endpoint uses inventory.zoho.* (per Zoho docs)
const DC_INVENTORY_UI: Record<string, string> = {
  com: 'https://inventory.zoho.com',
  in: 'https://inventory.zoho.in',
  eu: 'https://inventory.zoho.eu',
  'com.au': 'https://inventory.zoho.com.au',
}

export async function inventoryApi<T>(params: {
  settings: ZohoSettings
  path: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: object
}): Promise<T> {
  const { settings, path, method = 'GET', body } = params
  const dc = settings.datacenter || 'com'
  const base = DC_BASE[dc] || DC_BASE.com
  const orgId = settings.organization_id

  const accessToken = await getZohoAccessToken(settings)

  const sep = path.includes('?') ? '&' : '?'
  const url = `${base}/inventory/v1${path}${sep}organization_id=${orgId}`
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
    throw new Error(`Zoho Inventory API: ${msg}`)
  }

  return data as T
}

/** Create or get Zoho Inventory contact */
export async function createOrGetInventoryContact(
  settings: ZohoSettings,
  existingZohoId: string | null,
  contact: { name: string; email?: string; phone?: string; address?: string; city?: string; state?: string; zip?: string }
): Promise<string> {
  if (existingZohoId) return existingZohoId

  const body: Record<string, unknown> = {
    contact_name: contact.name,
    email: contact.email || undefined,
    phone: contact.phone || undefined,
  }
  if (contact.address) {
    body.billing_address = {
      address: contact.address,
      city: contact.city || '',
      state: contact.state || '',
      zip: contact.zip || '',
    }
  }

  const res = await inventoryApi<{ contact: { contact_id: string } }>({
    settings,
    path: '/contacts',
    method: 'POST',
    body,
  })
  return res.contact.contact_id
}

/** Create or update Zoho Inventory item */
export async function createOrUpdateInventoryItem(
  settings: ZohoSettings,
  existingZohoId: string | null,
  item: { name: string; description?: string; rate: number; sku?: string }
): Promise<string> {
  const body: Record<string, unknown> = {
    name: item.name,
    description: item.description || item.name,
    rate: item.rate,
    sku: item.sku || undefined,
  }

  if (existingZohoId) {
    await inventoryApi({
      settings,
      path: `/items/${existingZohoId}`,
      method: 'PUT',
      body: { name: item.name, description: item.description || item.name, rate: item.rate, sku: item.sku },
    })
    return existingZohoId
  }

  const res = await inventoryApi<{ item: { item_id: string } }>({
    settings,
    path: '/items',
    method: 'POST',
    body,
  })
  return res.item.item_id
}

/** List all items from Zoho Inventory (with pagination) */
export async function listInventoryItems(
  settings: ZohoSettings,
  page = 1
): Promise<{
  items: Array<{ item_id: string; name: string; rate: number; description?: string; sku?: string; status: string }>
  has_more: boolean
}> {
  // Zoho Inventory uses page_no (1-based); omit for first page to avoid "Invalid value passed for page"
  const query = page <= 1 ? '' : `?page_no=${page}`
  const res = await inventoryApi<{
    items?: Array<
      | { item_id: string; name: string; rate: number; description?: string; sku?: string; status: string }
      | { item: { item_id: string; name: string; rate: number; description?: string; sku?: string; status: string } }
    >
    page_context?: { has_more_page?: boolean }
  }>({
    settings,
    path: `/items${query}`,
  })
  const raw = res.items || []
  const items: Array<{ item_id: string; name: string; rate: number; description?: string; sku?: string; status: string }> = raw.map((x) => {
    const row = 'item' in x && x.item ? x.item : x
    const base = row as { item_id: string; name: string; rate: number; description?: string; sku?: string; status?: string }
    return { ...base, status: base.status ?? 'active' }
  })
  const hasMore = res.page_context?.has_more_page ?? false
  return { items, has_more: hasMore }
}

/** Fetch item image from Zoho Inventory (returns buffer + ext or null if no image) */
export async function getInventoryItemImage(
  settings: ZohoSettings,
  itemId: string
): Promise<{ buffer: ArrayBuffer; ext: string } | null> {
  const dc = settings.datacenter || 'com'
  const orgId = settings.organization_id
  const accessToken = await getZohoAccessToken(settings)
  // Try inventory.zoho.* domain first (per Zoho docs), then zohoapis.*
  const bases = [
    (DC_INVENTORY_UI[dc] || DC_INVENTORY_UI.com) + '/api/v1',
    (DC_BASE[dc] || DC_BASE.com) + '/inventory/v1',
  ]
  for (const base of bases) {
    const url = `${base}/items/${itemId}/image?organization_id=${orgId}`
    const res = await fetch(url, {
      headers: { Authorization: `Zoho-oauthtoken ${accessToken}` },
    })
    if (!res.ok) continue
    const buffer = await res.arrayBuffer()
    if (!buffer || buffer.byteLength < 100) continue
    const ct = res.headers.get('content-type') || ''
    if (ct.includes('application/json')) continue
    const ext = ct.includes('png') ? 'png' : ct.includes('gif') ? 'gif' : ct.includes('webp') ? 'webp' : 'jpg'
    return { buffer, ext }
  }
  return null
}

/** Full Zoho Inventory item (retrieve endpoint) - for type, color, description */
export interface ZohoInventoryItemFull {
  item_id: string
  name: string
  rate?: number
  description?: string
  sku?: string
  status?: string
  category?: string
  category_id?: string
  category_name?: string
  group_id?: string
  group_name?: string
  item_group_id?: string
  item_group_name?: string
  custom_fields?: Array<{ label?: string; api_name?: string; value?: string }>
  custom_field?: Array<{ label?: string; api_name?: string; value?: string }>
  documents?: Array<{ document_id: string; file_type?: string }>
}

/** Retrieve full item from Zoho Inventory (group, custom fields for type/color) */
export async function getInventoryItem(
  settings: ZohoSettings,
  itemId: string
): Promise<ZohoInventoryItemFull | null> {
  try {
    const res = await inventoryApi<{ item?: unknown }>({
      settings,
      path: `/items/${itemId}`,
    })
    const item = res.item ?? res
    return item as ZohoInventoryItemFull
  } catch {
    return null
  }
}

/** Map Zoho item to category (furniture | appliances) and color */
export function mapZohoItemToCategoryAndColor(item: ZohoInventoryItemFull | null): { category: 'furniture' | 'appliances'; color: string | null } {
  let category: 'furniture' | 'appliances' = 'furniture'
  let color: string | null = null
  if (!item) return { category, color }

  // 1. Built-in Category field (Primary Details)
  const catName = (item.category || item.category_name || '').trim().toLowerCase()
  if (catName) {
    if (/appliance/.test(catName)) category = 'appliances'
    else if (/furniture/.test(catName)) category = 'furniture'
  }

  // 2. Item group
  const groupName = (item.group_name || item.item_group_name || '').toLowerCase()
  if (!catName && /appliance/.test(groupName)) category = 'appliances'
  else if (!catName && /furniture/.test(groupName)) category = 'furniture'

  // 3. Custom fields
  const customFields = item.custom_fields || item.custom_field || []
  for (const f of customFields) {
    const label = (f.label || f.api_name || '').toLowerCase()
    const val = (f.value || '').trim()
    if (!val) continue
    if (/type|category|group/.test(label)) {
      const v = val.toLowerCase()
      if (/appliance/.test(v)) category = 'appliances'
      else if (/furniture/.test(v)) category = 'furniture'
    }
    if (/color|colour/.test(label)) color = val
  }
  return { category, color }
}

/** Get item stock from Zoho Inventory */
export async function getInventoryItemStock(
  settings: ZohoSettings,
  itemId: string
): Promise<{ quantity: number } | null> {
  try {
    const res = await inventoryApi<{ item: { stock_on_hand: number } }>({
      settings,
      path: `/items/${itemId}`,
    })
    return { quantity: res.item?.stock_on_hand ?? 0 }
  } catch {
    return null
  }
}

/** Create Zoho Inventory Sales Order */
export async function createInventorySalesOrder(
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

  const res = await inventoryApi<{ salesorder: { salesorder_id: string } }>({
    settings,
    path: '/salesorders',
    method: 'POST',
    body,
  })
  return res.salesorder.salesorder_id
}
