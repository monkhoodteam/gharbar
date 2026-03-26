/**
 * Build Zoho portal URLs for opening CRM (Contacts, Deals) and Books (Sales Orders) in the browser.
 * Used in admin to map KYC ↔ CRM Contact and Order ↔ Deal ↔ Sales Order.
 */
const CRM_BASE: Record<string, string> = {
  com: 'https://crm.zoho.com',
  in: 'https://crm.zoho.in',
  eu: 'https://crm.zoho.eu',
  'com.au': 'https://crm.zoho.com.au',
}
const BOOKS_BASE: Record<string, string> = {
  com: 'https://books.zoho.com',
  in: 'https://books.zoho.in',
  eu: 'https://books.zoho.eu',
  'com.au': 'https://books.zoho.com.au',
}

export function getCrmContactUrl(contactId: string, datacenter: string = 'com'): string {
  const base = CRM_BASE[datacenter] || CRM_BASE.com
  return `${base}/crm/EntityInfo?module=Contacts&id=${encodeURIComponent(contactId)}`
}

export function getCrmDealUrl(dealId: string, datacenter: string = 'com'): string {
  const base = CRM_BASE[datacenter] || CRM_BASE.com
  return `${base}/crm/EntityInfo?module=Deals&id=${encodeURIComponent(dealId)}`
}

export function getBooksSalesOrderUrl(
  salesOrderId: string,
  datacenter: string = 'com',
  organizationId?: string
): string {
  const base = BOOKS_BASE[datacenter] || BOOKS_BASE.com
  if (organizationId) {
    return `${base}/app/${organizationId}/salesorders/${encodeURIComponent(salesOrderId)}`
  }
  return `${base}/books/#/salesorders/view/${encodeURIComponent(salesOrderId)}`
}
