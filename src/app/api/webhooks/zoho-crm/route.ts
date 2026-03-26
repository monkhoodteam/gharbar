/**
 * Zoho CRM webhook endpoint - receives notifications when Deals or Contacts are updated.
 *
 * Setup: Enable Notifications via Zoho CRM API (POST /crm/v5/actions/watch):
 *   - Deals.edit → updates linked order (stage → kyc_status, delivery, etc.)
 *   - Contacts.edit → syncs Contact fields to app profile (name, email, phone, addresses, etc.) and KYC_Status → profile + orders
 *   notify_url: https://YOUR_DOMAIN/api/webhooks/zoho-crm
 *   Optional: token + ZOHO_CRM_WEBHOOK_TOKEN env to verify
 *
 * When you edit a Contact in CRM (name, phone, email, Shipping Address, Permanent Address, College, etc.),
 * the app updates the customer's profile so the next time they log in they see the CRM data.
 */

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { getCrmDeal, getCrmContact } from '@/lib/zohoCrm'
import type { ZohoSettings } from '@/lib/zohoBooks'

const STAGE_TO_ORDER_UPDATES: Record<
  string,
  Partial<{
    kyc_status: string
    kyc_rejection_reason: string | null
    kyc_approved_at: string | null
    delivery_status: string
    out_for_delivery_at: string
    delivery_completed_at: string
    pro_rata_paid_at: string
  }>
> = {
  'Closed Lost': {
    kyc_status: 'REJECTED',
    kyc_rejection_reason: 'Updated from Zoho CRM',
  },
  'Closed Won': {
    delivery_completed_at: 'now',
    pro_rata_paid_at: 'now',
    delivery_status: 'DELIVERED',
  },
  Negotiation: {
    out_for_delivery_at: 'now',
    delivery_status: 'OUT_FOR_DELIVERY',
  },
  Proposal: {
    kyc_status: 'APPROVED',
    kyc_approved_at: 'now',
    kyc_rejection_reason: null,
    delivery_status: 'SCHEDULED',
  },
  Qualification: {
    // Only update if we want to reflect "back to qualification" - skip for safety
  },
}

/** Zoho returns picklist/lookup as string or { name: string }. Normalize to string. */
function str(val: unknown): string {
  if (typeof val === 'string') return val.trim()
  if (val && typeof val === 'object' && 'name' in val && typeof (val as { name?: string }).name === 'string') {
    return String((val as { name: string }).name).trim()
  }
  return ''
}

/** All Contact/KYC fields we pull from CRM to update app profile (full two-way sync). */
const CONTACT_PROFILE_FIELDS = [
  'First_Name',
  'Last_Name',
  'Email',
  'Phone',
  'Mailing_Street',
  'Mailing_City',
  'Mailing_State',
  'Mailing_Zip',
  'Shipping_Address',
  'Permanent_Address',
  'College',
  'Father_Name',
  'Alt_Phone',
  'Alt_Number',
  'KYC_Status',
  'ID_Type',
  'ID_Number',
  'Govt_ID',
  'College_ID',
  'House_Rent_Agreement',
  'Photo',
  'Gov_ID_Verified',
]

export async function POST(request: NextRequest) {
  if (process.env.ZOHO_CRM_ENABLED === 'false') {
    return NextResponse.json({ ok: true, message: 'CRM disabled' })
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }

  let body: {
    module?: string
    ids?: string[]
    operation?: string
    channel_id?: string
    token?: string
    affected_fields?: { field_name?: string; new_value?: string }[]
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { module: mod, ids } = body
  if ((mod !== 'Deals' && mod !== 'Contacts') || !ids?.length) {
    return NextResponse.json({ ok: true, message: 'Ignored - not Deals/Contacts or no ids' })
  }

  // Optional: verify token if ZOHO_CRM_WEBHOOK_TOKEN is set
  const expectedToken = process.env.ZOHO_CRM_WEBHOOK_TOKEN
  if (expectedToken && body.token && body.token !== expectedToken) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) {
    return NextResponse.json({ error: 'Zoho not connected' }, { status: 500 })
  }

  const s = settings as ZohoSettings
  const now = new Date().toISOString()

  if (mod === 'Contacts') {
    for (const contactId of ids) {
      try {
        const { data: mapping } = await supabaseAdmin
          .from('zoho_crm_contact_mapping')
          .select('user_id')
          .eq('zoho_crm_contact_id', contactId)
          .single()
        if (!mapping?.user_id) continue

        const contact = await getCrmContact(s, contactId, CONTACT_PROFILE_FIELDS)
        if (!contact) continue

        const firstName = str(contact.First_Name)
        const lastName = str(contact.Last_Name)
        const email = str(contact.Email)
        const phone = str(contact.Phone)
        const mailingStreet = str(contact.Mailing_Street)
        const mailingCity = str(contact.Mailing_City)
        const mailingState = str(contact.Mailing_State)
        const mailingZip = str(contact.Mailing_Zip)
        const shippingAddress = str(contact.Shipping_Address)
        const permanentAddress = str(contact.Permanent_Address)
        const college = str(contact.College)
        const fatherName = str(contact.Father_Name)
        const altPhone = str(contact.Alt_Phone) || str(contact.Alt_Number)
        const kycStatusStr = str(contact.KYC_Status).toLowerCase()
        const idType = str(contact.ID_Type)
        const idNumber = str(contact.ID_Number)
        const govtIdUrl = str(contact.Govt_ID)
        const collegeIdUrl = str(contact.College_ID)
        const houseRentUrl = str(contact.House_Rent_Agreement)
        const photoUrl = str(contact.Photo)
        const govIdVerifiedRaw = contact.Gov_ID_Verified
        const govIdVerified =
          govIdVerifiedRaw === true ||
          govIdVerifiedRaw === 'true' ||
          (typeof govIdVerifiedRaw === 'string' && govIdVerifiedRaw.toLowerCase() === 'true')

        // CRM → app: update user_profiles with full Contact/KYC data (every field synced)
        const profileUpdates: Record<string, unknown> = {
          updated_at: now,
        }
        if (firstName) profileUpdates.first_name = firstName
        if (lastName) profileUpdates.last_name = lastName
        if (firstName || lastName) profileUpdates.full_name = `${firstName} ${lastName}`.trim() || undefined
        if (email) profileUpdates.email = email
        if (phone) profileUpdates.phone = phone
        if (altPhone) profileUpdates.alternate_phone = altPhone
        // Delivery address: prefer Shipping_Address (full text), else use Mailing_* components
        if (shippingAddress) {
          profileUpdates.address_line1 = shippingAddress
        } else if (mailingStreet) {
          profileUpdates.address_line1 = mailingStreet
        }
        if (mailingCity) profileUpdates.city = mailingCity
        if (mailingState) profileUpdates.state = mailingState
        if (mailingZip) profileUpdates.pincode = mailingZip
        if (permanentAddress) profileUpdates.permanent_address_line1 = permanentAddress
        if (college) profileUpdates.college_name = college
        if (fatherName) profileUpdates.father_name = fatherName
        // KYC IDs and document URLs (stored as URL strings in app)
        if (idType) profileUpdates.id_type = idType
        if (idNumber) profileUpdates.id_number = idNumber
        if (govtIdUrl) profileUpdates.gov_id_url = govtIdUrl
        if (collegeIdUrl) profileUpdates.college_id_url = collegeIdUrl
        if (houseRentUrl) profileUpdates.house_rent_agreement_url = houseRentUrl
        if (photoUrl) profileUpdates.selfie_url = photoUrl
        if (contact.Gov_ID_Verified !== undefined && contact.Gov_ID_Verified !== null) {
          profileUpdates.gov_id_verified = govIdVerified
        }

        // KYC_Status in CRM → profile status + orders
        let profileStatus: 'verified' | 'rejected' | 'pending' | null = null
        let orderKycStatus: 'APPROVED' | 'REJECTED' | null = null
        let orderUpdates: Record<string, unknown> = {}

        if (kycStatusStr === 'approve' || kycStatusStr === 'approved') {
          profileStatus = 'verified'
          orderKycStatus = 'APPROVED'
          orderUpdates = {
            kyc_status: 'APPROVED',
            kyc_approved_at: now,
            kyc_rejection_reason: null,
            delivery_status: 'SCHEDULED',
          }
        } else if (kycStatusStr === 'reject' || kycStatusStr === 'rejected') {
          profileStatus = 'rejected'
          orderKycStatus = 'REJECTED'
          orderUpdates = {
            kyc_status: 'REJECTED',
            kyc_rejection_reason: 'Updated from Zoho CRM Contact',
          }
        } else if (kycStatusStr === 'pending') {
          profileStatus = 'pending'
        }

        if (profileStatus) profileUpdates.status = profileStatus

        if (Object.keys(profileUpdates).length > 1) {
          await supabaseAdmin
            .from('user_profiles')
            .update(profileUpdates)
            .eq('user_id', mapping.user_id)
        }

        if (orderKycStatus && Object.keys(orderUpdates).length > 0) {
          await supabaseAdmin
            .from('orders')
            .update(orderUpdates)
            .eq('user_id', mapping.user_id)
            .eq('kyc_status', 'SUBMITTED')
        }
      } catch (e) {
        console.error('Zoho CRM webhook: failed to process contact', contactId, e)
      }
    }
    return NextResponse.json({ ok: true })
  }

  for (const dealId of ids) {
    try {
      const { data: mapping } = await supabaseAdmin
        .from('zoho_crm_deal_mapping')
        .select('order_id')
        .eq('zoho_crm_deal_id', dealId)
        .single()

      if (!mapping?.order_id) continue

      // Fetch current Deal Stage from Zoho (most reliable)
      const deal = await getCrmDeal(s, dealId)
      const stageVal = deal?.Stage
      const stage = typeof stageVal === 'string' ? stageVal : (stageVal as unknown as { name?: string })?.name
      if (!stage) continue

      const template = STAGE_TO_ORDER_UPDATES[stage]
      if (!template) continue

      const updates: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(template)) {
        if (v === 'now') {
          updates[k] = now
        } else if (v !== undefined) {
          updates[k] = v
        }
      }

      if (Object.keys(updates).length === 0) continue

      // For "Proposal" and "Negotiation", avoid overwriting more advanced states
      const { data: order } = await supabaseAdmin
        .from('orders')
        .select('kyc_status, delivery_completed_at, pro_rata_paid_at')
        .eq('id', mapping.order_id)
        .single()

      if (order) {
        if (stage === 'Proposal' && order.kyc_status === 'REJECTED') continue
        if (stage === 'Negotiation' && order.delivery_completed_at) continue
      }

      await supabaseAdmin.from('orders').update(updates).eq('id', mapping.order_id)
    } catch (e) {
      console.error('Zoho CRM webhook: failed to process deal', dealId, e)
    }
  }

  return NextResponse.json({ ok: true })
}
