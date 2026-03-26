import { supabase } from '@/lib/supabase'

const KYC_BUCKET = 'kyc-documents'

export interface KycProfile {
  id: string
  user_id: string
  full_name: string
  phone: string
  email: string | null
  college_name: string | null
  address_line1: string
  address_line2: string | null
  city: string
  state: string
  pincode: string
  permanent_address_line1: string | null
  permanent_address_line2: string | null
  permanent_city: string | null
  permanent_state: string | null
  permanent_pincode: string | null
  id_type: string
  id_number: string
  gov_id_verified: boolean
  college_id_url: string | null
  house_rent_agreement_url: string | null
  phone_verified: boolean
  status: 'pending' | 'verified' | 'rejected'
}

export interface KycSubmitData {
  full_name: string
  phone: string
  email: string
  college_name: string
  address_line1: string
  address_line2?: string
  city: string
  state: string
  pincode: string
  permanent_address_line1: string
  permanent_address_line2?: string
  permanent_city: string
  permanent_state: string
  permanent_pincode: string
  id_type: 'aadhaar' | 'pan'
  id_number: string
  gov_id_verified: boolean
  phone_verified?: boolean
}

export async function getKycStatus(userId: string): Promise<KycProfile | null> {
  const { data } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .single()

  return data
}

export function isKycVerified(profile: KycProfile | null): boolean {
  return profile?.status === 'verified'
}

export async function uploadKycDocument(
  userId: string,
  file: File,
  type: 'college_id' | 'house_rent_agreement'
): Promise<{ path: string } | { error: string }> {
  const ext = file.name.split('.').pop() || 'pdf'
  const path = `${userId}/${type}_${Date.now()}.${ext}`

  const { error } = await supabase.storage
    .from(KYC_BUCKET)
    .upload(path, file, { upsert: true })

  if (error) return { error: error.message }
  return { path }
}

export function getDocumentUrl(path: string): string {
  const { data } = supabase.storage.from(KYC_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** Create signed URL for private bucket (use if bucket is private) */
export async function getDocumentSignedUrl(path: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from(KYC_BUCKET)
    .createSignedUrl(path, expiresIn)
  if (error) return ''
  return data?.signedUrl || ''
}

export async function submitKyc(
  userId: string,
  data: KycSubmitData,
  collegeIdPath?: string,
  houseRentAgreementPath?: string
): Promise<{ error: string | null }> {
  const payload = {
    user_id: userId,
    full_name: data.full_name,
    phone: data.phone,
    email: data.email,
    college_name: data.college_name,
    address_line1: data.address_line1,
    address_line2: data.address_line2 || null,
    city: data.city,
    state: data.state,
    pincode: data.pincode,
    permanent_address_line1: data.permanent_address_line1,
    permanent_address_line2: data.permanent_address_line2 || null,
    permanent_city: data.permanent_city,
    permanent_state: data.permanent_state,
    permanent_pincode: data.permanent_pincode,
    id_type: data.id_type,
    id_number: data.id_number,
    gov_id_verified: data.gov_id_verified,
    college_id_url: collegeIdPath || null,
    house_rent_agreement_url: houseRentAgreementPath || null,
      phone_verified: data.phone_verified ?? false,
    status: 'pending',
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase.from('user_profiles').upsert(payload, { onConflict: 'user_id' })
  return { error: error?.message || null }
}

/** Update profile (edit existing) - preserves status, used for managing KYC details */
export async function updateProfile(
  userId: string,
  data: Partial<KycSubmitData> & { college_id_url?: string | null; house_rent_agreement_url?: string | null }
): Promise<{ error: string | null }> {
  const existing = await getKycStatus(userId)
  if (!existing) return { error: 'Profile not found' }

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    ...(data.full_name != null && { full_name: data.full_name }),
    ...(data.phone != null && { phone: data.phone }),
    ...(data.email != null && { email: data.email }),
    ...(data.college_name != null && { college_name: data.college_name }),
    ...(data.address_line1 != null && { address_line1: data.address_line1 }),
    ...(data.address_line2 !== undefined && { address_line2: data.address_line2 || null }),
    ...(data.city != null && { city: data.city }),
    ...(data.state != null && { state: data.state }),
    ...(data.pincode != null && { pincode: data.pincode }),
    ...(data.permanent_address_line1 != null && { permanent_address_line1: data.permanent_address_line1 }),
    ...(data.permanent_address_line2 !== undefined && { permanent_address_line2: data.permanent_address_line2 || null }),
    ...(data.permanent_city != null && { permanent_city: data.permanent_city }),
    ...(data.permanent_state != null && { permanent_state: data.permanent_state }),
    ...(data.permanent_pincode != null && { permanent_pincode: data.permanent_pincode }),
    ...(data.id_type != null && { id_type: data.id_type }),
    ...(data.id_number != null && { id_number: data.id_number }),
    ...(data.college_id_url !== undefined && { college_id_url: data.college_id_url }),
    ...(data.house_rent_agreement_url !== undefined && { house_rent_agreement_url: data.house_rent_agreement_url }),
  }

  const { error } = await supabase.from('user_profiles').update(payload).eq('user_id', userId)
  return { error: error?.message || null }
}

export async function updateOrderKycStatus(
  orderNumber: string,
  userId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('orders')
    .update({ kyc_status: 'SUBMITTED' })
    .eq('order_number', orderNumber)
    .eq('user_id', userId)

  return { error: error?.message || null }
}

/** Update ALL pending orders for user to SUBMITTED (use when order param may be missing) */
export async function updateAllPendingOrdersKycStatus(userId: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('orders')
    .update({ kyc_status: 'SUBMITTED' })
    .eq('user_id', userId)
    .eq('kyc_status', 'NOT_STARTED')

  return { error: error?.message || null }
}

/** Simulated OTP verification - in production, integrate with UIDAI/PAN APIs */
export function verifyOtpSimulated(otp: string): boolean {
  return otp === '123456'
}
