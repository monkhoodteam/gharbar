'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import {
  getKycStatus,
  submitKyc,
  updateOrderKycStatus,
  updateAllPendingOrdersKycStatus,
  uploadKycDocument,
  verifyOtpSimulated,
  type KycSubmitData,
} from '@/lib/kyc'

const ID_TYPES = [
  { value: 'aadhaar', label: 'Aadhaar' },
  { value: 'pan', label: 'PAN' },
] as const

function KycPageContent() {
  const { user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const orderNumber = searchParams.get('order')
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Partial<KycSubmitData> & { id_type: 'aadhaar' | 'pan' } | null>(null)
  const [otp, setOtp] = useState('')
  const [otpVerified, setOtpVerified] = useState(false)
  const [phoneOtp, setPhoneOtp] = useState('')
  const [phoneOtpVerified, setPhoneOtpVerified] = useState(false)
  const [phoneOtpSending, setPhoneOtpSending] = useState(false)
  const [phoneOtpSent, setPhoneOtpSent] = useState(false)
  const [collegeIdFile, setCollegeIdFile] = useState<File | null>(null)
  const [houseRentFile, setHouseRentFile] = useState<File | null>(null)
  const collegeIdInputRef = useRef<HTMLInputElement>(null)
  const houseRentInputRef = useRef<HTMLInputElement>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!user) return
    const uid = user.id

    async function load() {
      const p = await getKycStatus(uid)
      if (p) {
        setProfile({
          full_name: p.full_name,
          phone: p.phone,
          email: p.email || user?.email || '',
          college_name: p.college_name || '',
          address_line1: p.address_line1,
          address_line2: p.address_line2 || '',
          city: p.city,
          state: p.state,
          pincode: p.pincode,
          permanent_address_line1: p.permanent_address_line1 || p.address_line1,
          permanent_address_line2: p.permanent_address_line2 || '',
          permanent_city: p.permanent_city || p.city,
          permanent_state: p.permanent_state || p.state,
          permanent_pincode: p.permanent_pincode || p.pincode,
          id_type: (p.id_type as 'aadhaar' | 'pan') || 'aadhaar',
          id_number: p.id_number,
          gov_id_verified: p.gov_id_verified ?? false,
        })
        setOtpVerified(p.gov_id_verified ?? false)
        setPhoneOtpVerified((p as { phone_verified?: boolean }).phone_verified ?? false)
      } else {
        setProfile({
          full_name: '',
          phone: '',
          email: user?.email || '',
          college_name: '',
          address_line1: '',
          address_line2: '',
          city: '',
          state: '',
          pincode: '',
          permanent_address_line1: '',
          permanent_address_line2: '',
          permanent_city: '',
          permanent_state: '',
          permanent_pincode: '',
          id_type: 'aadhaar',
          id_number: '',
          gov_id_verified: false,
        })
      }
      setLoading(false)
    }

    load()
  }, [user])

  const handleVerifyOtp = () => {
    if (verifyOtpSimulated(otp)) {
      setOtpVerified(true)
      setError('')
    } else {
      setError('Invalid OTP. Use 123456 for demo.')
    }
  }

  const handleSendPhoneOtp = async () => {
    const phone = profile?.phone?.trim()
    if (!phone || phone.length < 10) {
      setError('Enter a valid 10-digit phone number first.')
      return
    }
    setError('')
    setPhoneOtpSending(true)
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP')
      setPhoneOtpSent(true)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPhoneOtpSending(false)
    }
  }

  const handleVerifyPhoneOtp = async () => {
    const phone = profile?.phone?.trim()
    if (!phone || !phoneOtp) {
      setError('Enter phone and OTP.')
      return
    }
    setError('')
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp: phoneOtp }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Invalid OTP')
      setPhoneOtpVerified(true)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile) return

    setError('')
    setSubmitting(true)

    if (!phoneOtpVerified) {
      setError('Please verify your phone number with OTP first.')
      setSubmitting(false)
      return
    }

    if (!otpVerified) {
      setError('Please verify your Government ID with OTP first.')
      setSubmitting(false)
      return
    }

    const existingProfile = await getKycStatus(user.id)
    const hasCollegeIdExisting = existingProfile?.college_id_url
    const hasHouseRentExisting = existingProfile?.house_rent_agreement_url

    if (!collegeIdFile && !hasCollegeIdExisting) {
      setError('College ID document is mandatory.')
      setSubmitting(false)
      return
    }

    if (!houseRentFile && !hasHouseRentExisting) {
      setError('House Rent Agreement is mandatory for address verification.')
      setSubmitting(false)
      return
    }

    let collegeIdPath: string | undefined = hasCollegeIdExisting || undefined
    let houseRentPath: string | undefined = hasHouseRentExisting || undefined

    if (collegeIdFile) {
      const collegeUpload = await uploadKycDocument(user.id, collegeIdFile, 'college_id')
      if ('error' in collegeUpload) {
        setError(collegeUpload.error || 'Failed to upload College ID.')
        setSubmitting(false)
        return
      }
      collegeIdPath = collegeUpload.path
    }

    if (houseRentFile) {
      const houseRentUpload = await uploadKycDocument(user.id, houseRentFile, 'house_rent_agreement')
      if ('error' in houseRentUpload) {
        setError(houseRentUpload.error || 'Failed to upload House Rent Agreement.')
        setSubmitting(false)
        return
      }
      houseRentPath = houseRentUpload.path
    }

    const submitData: KycSubmitData = {
      ...profile,
      full_name: profile.full_name!,
      phone: profile.phone!,
      email: profile.email!,
      college_name: profile.college_name!,
      address_line1: profile.address_line1!,
      city: profile.city!,
      state: profile.state!,
      pincode: profile.pincode!,
      permanent_address_line1: profile.permanent_address_line1!,
      permanent_city: profile.permanent_city!,
      permanent_state: profile.permanent_state!,
      permanent_pincode: profile.permanent_pincode!,
      id_type: profile.id_type,
      id_number: profile.id_number!,
      gov_id_verified: true,
      phone_verified: true,
    }

    const { error: err } = await submitKyc(user.id, submitData, collegeIdPath, houseRentPath)

    if (!err) {
      if (orderNumber) {
        await updateOrderKycStatus(orderNumber, user.id)
      } else {
        await updateAllPendingOrdersKycStatus(user.id)
      }
      fetch('/api/kyc/sync-to-crm', { method: 'POST' }).catch(() => {})
    }

    setSubmitting(false)
    if (err) {
      setError(err)
      return
    }

    setSuccess(true)
    setTimeout(() => router.push(orderNumber ? '/portal/orders' : '/portal/dashboard'), 2000)
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">KYC Verification</h1>
        <p className="text-gray-600 mb-8">Please log in to complete KYC.</p>
        <Link href="/login?redirect=/kyc" className="text-gharbar-primary font-medium hover:underline">
          Login
        </Link>
      </div>
    )
  }

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 py-16">Loading...</div>
  }

  if (success) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">KYC submitted</h1>
        <p className="text-gray-600 mb-4">
          Your details have been submitted. We will verify within 24 hours.
        </p>
        <p className="text-sm text-gray-500 mb-6">
          Delivery will be scheduled after KYC approval.
        </p>
        <Link href={orderNumber ? '/portal/orders' : '/portal/dashboard'} className="inline-block text-gharbar-primary font-medium hover:underline">
          {orderNumber ? 'View my orders' : 'Go to dashboard'}
        </Link>
      </div>
    )
  }

  const set = (key: keyof NonNullable<typeof profile>, value: string | boolean) => {
    setProfile((p) => (p ? { ...p, [key]: value } : null))
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold text-gharbar-dark mb-2">KYC Verification</h1>
      {orderNumber ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-8">
          <p className="font-medium text-amber-900">KYC is mandatory to process delivery.</p>
          <p className="text-sm text-amber-800 mt-1">
            Complete KYC to unlock delivery scheduling. Documents are verified within 24 hours.
          </p>
        </div>
      ) : (
        <p className="text-gray-600 mb-8">Complete your details and ID verification for delivery.</p>
      )}
      {profile?.full_name && (
        <p className="text-sm text-gray-600 mb-6">
          Your profile is used for all orders. Manage it from <Link href="/portal/profile" className="text-gharbar-primary hover:underline">Profile</Link>.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic details */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Basic details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Full name</label>
              <input type="text" required value={profile?.full_name || ''} onChange={(e) => set('full_name', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Phone</label>
              <input
                type="tel"
                required
                value={profile?.phone || ''}
                onChange={(e) => {
                  set('phone', e.target.value)
                  setPhoneOtpVerified(false)
                  setPhoneOtpSent(false)
                }}
                disabled={phoneOtpVerified}
                className="w-full px-4 py-2 border border-gray-200 rounded-md disabled:bg-gray-50"
                placeholder="10-digit mobile number"
              />
              {!phoneOtpVerified ? (
                <div className="mt-2 flex flex-wrap gap-2 items-center">
                  <button
                    type="button"
                    onClick={handleSendPhoneOtp}
                    disabled={phoneOtpSending || !profile?.phone?.trim() || profile.phone.length < 10}
                    className="px-3 py-1.5 text-sm bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent disabled:opacity-50"
                  >
                    {phoneOtpSending ? 'Sending...' : 'Send OTP'}
                  </button>
                  {phoneOtpSent && (
                    <>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={phoneOtp}
                        onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter OTP"
                        className="w-24 px-3 py-1.5 border border-gray-200 rounded-md text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyPhoneOtp}
                        className="px-3 py-1.5 text-sm border border-gharbar-primary text-gharbar-primary rounded-md hover:bg-gharbar-primary/5"
                      >
                        Verify
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-sm text-green-600 font-medium">✓ Phone verified</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Email</label>
              <input type="email" required value={profile?.email || ''} onChange={(e) => set('email', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gharbar-dark mb-1">College name</label>
              <input type="text" required value={profile?.college_name || ''} onChange={(e) => set('college_name', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" placeholder="e.g. IIT Delhi" />
            </div>
          </div>
        </div>

        {/* Delivery address */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Delivery address (current residence)</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Address line 1</label>
              <input type="text" required value={profile?.address_line1 || ''} onChange={(e) => set('address_line1', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Address line 2 (optional)</label>
              <input type="text" value={profile?.address_line2 || ''} onChange={(e) => set('address_line2', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">City</label>
                <input type="text" required value={profile?.city || ''} onChange={(e) => set('city', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">State</label>
                <input type="text" required value={profile?.state || ''} onChange={(e) => set('state', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">Pincode</label>
                <input type="text" required pattern="[0-9]{6}" maxLength={6} value={profile?.pincode || ''} onChange={(e) => set('pincode', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
            </div>
          </div>
        </div>

        {/* Permanent address */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Permanent address</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Address line 1</label>
              <input type="text" required value={profile?.permanent_address_line1 || ''} onChange={(e) => set('permanent_address_line1', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Address line 2 (optional)</label>
              <input type="text" value={profile?.permanent_address_line2 || ''} onChange={(e) => set('permanent_address_line2', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">City</label>
                <input type="text" required value={profile?.permanent_city || ''} onChange={(e) => set('permanent_city', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">State</label>
                <input type="text" required value={profile?.permanent_state || ''} onChange={(e) => set('permanent_state', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gharbar-dark mb-1">Pincode</label>
                <input type="text" required pattern="[0-9]{6}" maxLength={6} value={profile?.permanent_pincode || ''} onChange={(e) => set('permanent_pincode', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" />
              </div>
            </div>
          </div>
        </div>

        {/* Government ID with OTP */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Identity verification (mandatory)</h2>
          <p className="text-sm text-gray-600 mb-4">Provide Aadhaar or PAN. OTP verification required.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">Government ID</label>
              <select value={profile?.id_type || 'aadhaar'} onChange={(e) => set('id_type', e.target.value as 'aadhaar' | 'pan')} className="w-full px-4 py-2 border border-gray-200 rounded-md">
                {ID_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gharbar-dark mb-1">ID number</label>
              <input type="text" required value={profile?.id_number || ''} onChange={(e) => set('id_number', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-md" placeholder={profile?.id_type === 'aadhaar' ? 'XXXX XXXX XXXX' : 'XXXXX1234X'} />
            </div>
          </div>
          {!otpVerified ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter OTP" maxLength={6} className="px-4 py-2 border border-gray-200 rounded-md w-32" />
              <button type="button" onClick={handleVerifyOtp} className="px-4 py-2 bg-gharbar-primary text-white text-sm rounded-md hover:bg-gharbar-accent">
                Verify OTP
              </button>
              <span className="text-xs text-gray-500 self-center">Demo: use 123456</span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-green-600 font-medium">✓ ID verified</p>
          )}
        </div>

        {/* College ID upload */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">College ID card (mandatory)</h2>
          <p className="text-sm text-gray-600 mb-2">Upload image or PDF of your college ID.</p>
          <input ref={collegeIdInputRef} type="file" accept="image/*,.pdf" onChange={(e) => setCollegeIdFile(e.target.files?.[0] || null)} className="hidden" />
          <button type="button" onClick={() => collegeIdInputRef.current?.click()} className="px-4 py-2 border border-gharbar-primary text-gharbar-primary rounded-md hover:bg-gharbar-primary/5">
            {collegeIdFile ? collegeIdFile.name : 'Choose file'}
          </button>
        </div>

        {/* House Rent Agreement */}
        <div className="p-4 bg-gharbar-light rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">House Rent Agreement (mandatory)</h2>
          <p className="text-sm text-gray-600 mb-2">Required for address verification. Upload image or PDF.</p>
          <input ref={houseRentInputRef} type="file" accept="image/*,.pdf" onChange={(e) => setHouseRentFile(e.target.files?.[0] || null)} className="hidden" />
          <button type="button" onClick={() => houseRentInputRef.current?.click()} className="px-4 py-2 border border-gharbar-primary text-gharbar-primary rounded-md hover:bg-gharbar-primary/5">
            {houseRentFile ? houseRentFile.name : 'Choose file'}
          </button>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        )}

        <button type="submit" disabled={submitting} className="w-full px-4 py-3 bg-gharbar-primary text-white font-medium rounded-md hover:bg-gharbar-accent transition disabled:opacity-50">
          {submitting ? 'Submitting...' : 'Submit KYC'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        <Link href={orderNumber ? '/portal/orders' : '/portal/dashboard'} className="text-gharbar-primary hover:underline">
          ← {orderNumber ? 'Back to orders' : 'Back to dashboard'}
        </Link>
      </p>
    </div>
  )
}

export default function KycPage() {
  return (
    <Suspense fallback={<div className="max-w-2xl mx-auto px-4 py-16">Loading...</div>}>
      <KycPageContent />
    </Suspense>
  )
}
