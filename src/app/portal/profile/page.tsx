'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { getKycStatus, updateProfile, uploadKycDocument, getDocumentUrl } from '@/lib/kyc'
import type { KycProfile } from '@/lib/kyc'

export default function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<KycProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState<Partial<KycProfile>>({})
  const [collegeIdFile, setCollegeIdFile] = useState<File | null>(null)
  const [houseRentFile, setHouseRentFile] = useState<File | null>(null)
  const [syncingToCrm, setSyncingToCrm] = useState(false)
  const collegeIdRef = useRef<HTMLInputElement>(null)
  const houseRentRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user) return
    const uid = user.id
    async function load() {
      const p = await getKycStatus(uid)
      setProfile(p)
      if (p) setForm(p)
      setLoading(false)
    }
    load()
  }, [user])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile) return

    setError('')
    setSuccess('')
    setSaving(true)

    let collegeIdPath = profile.college_id_url
    let houseRentPath = profile.house_rent_agreement_url

    if (collegeIdFile) {
      const res = await uploadKycDocument(user.id, collegeIdFile, 'college_id')
      if ('error' in res) {
        setError(res.error || 'Failed to upload College ID')
        setSaving(false)
        return
      }
      collegeIdPath = res.path
    }
    if (houseRentFile) {
      const res = await uploadKycDocument(user.id, houseRentFile, 'house_rent_agreement')
      if ('error' in res) {
        setError(res.error || 'Failed to upload House Rent Agreement')
        setSaving(false)
        return
      }
      houseRentPath = res.path
    }

    const { error: err } = await updateProfile(user.id, {
      full_name: form.full_name,
      phone: form.phone,
      email: form.email || undefined,
      college_name: form.college_name || undefined,
      address_line1: form.address_line1,
      address_line2: form.address_line2 || undefined,
      city: form.city,
      state: form.state,
      pincode: form.pincode,
      permanent_address_line1: form.permanent_address_line1 || undefined,
      permanent_address_line2: form.permanent_address_line2 || undefined,
      permanent_city: form.permanent_city || undefined,
      permanent_state: form.permanent_state || undefined,
      permanent_pincode: form.permanent_pincode || undefined,
      id_type: form.id_type as 'aadhaar' | 'pan',
      id_number: form.id_number,
      college_id_url: collegeIdPath,
      house_rent_agreement_url: houseRentPath,
    })

    setSaving(false)
    if (err) {
      setError(err)
      return
    }

    setSuccess('Profile updated. This profile is used for all your orders.')
    setEditing(false)
    setCollegeIdFile(null)
    setHouseRentFile(null)
    const updated = await getKycStatus(user.id)
    setProfile(updated)
    setForm(updated || {})
    // Sync updated profile to Zoho CRM Contact (delivery → Shipping Address, etc.)
    try {
      const res = await fetch('/api/kyc/sync-to-crm', { method: 'POST' })
      const data = await res.json()
      if (res.ok && data.ok) setSuccess((s) => s + ' CRM Contact updated.')
      else if (!res.ok && data?.error) setError((e) => (e ? `${e} Sync: ${data.error}` : `CRM sync: ${data.error}`))
    } catch {
      setError((e) => (e ? `${e} Sync failed.` : 'CRM sync failed. Try "Sync to CRM" below.'))
    }
  }

  const set = (key: keyof KycProfile, value: string | null) => {
    setForm((f) => ({ ...f, [key]: value }))
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600">Please log in.</p>
        <Link href="/login?redirect=/portal/profile" className="text-gharbar-primary font-medium hover:underline">Login</Link>
      </div>
    )
  }

  if (loading) return <div className="max-w-2xl mx-auto px-4 py-16">Loading...</div>

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-4">My Profile</h1>
        <p className="text-gray-600 mb-6">No KYC profile yet. Complete KYC to create your profile.</p>
        <Link href="/kyc" className="inline-flex px-4 py-2 bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent">
          Complete KYC
        </Link>
      </div>
    )
  }

  const statusLabel = profile.status === 'verified' ? 'Verified' : profile.status === 'rejected' ? 'Rejected' : 'Pending'

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <Link href="/portal/dashboard" className="text-sm text-gharbar-primary hover:underline mb-6 inline-block">
        ← Back to dashboard
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <h1 className="text-2xl font-bold text-gharbar-dark">My Profile</h1>
        <span
          className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${
            profile.status === 'verified'
              ? 'bg-green-100 text-green-800'
              : profile.status === 'rejected'
              ? 'bg-red-100 text-red-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          KYC: {statusLabel}
        </span>
      </div>

      <p className="text-gray-600 mb-6">
        This profile is used for all your orders. Update your details here and they will apply to future orders.
      </p>

      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg mb-6 text-green-800">{success}</div>
      )}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-6 text-red-800">{error}</div>
      )}

      {!editing ? (
        <>
          <div className="space-y-6">
            <div className="p-6 bg-gharbar-light rounded-lg">
              <h2 className="font-semibold text-gharbar-dark mb-4">Basic details</h2>
              <dl className="grid grid-cols-1 gap-2 text-sm">
                <div><dt className="text-gray-500">Name</dt><dd className="font-medium">{profile.full_name}</dd></div>
                <div><dt className="text-gray-500">Phone</dt><dd className="font-medium">{profile.phone}</dd></div>
                <div><dt className="text-gray-500">Email</dt><dd className="font-medium">{profile.email || '-'}</dd></div>
                <div><dt className="text-gray-500">College</dt><dd className="font-medium">{profile.college_name || '-'}</dd></div>
              </dl>
            </div>

            <div className="p-6 bg-gharbar-light rounded-lg">
              <h2 className="font-semibold text-gharbar-dark mb-4">Delivery address</h2>
              <p className="text-sm">
                {profile.address_line1}
                {profile.address_line2 && `, ${profile.address_line2}`}<br />
                {profile.city}, {profile.state} - {profile.pincode}
              </p>
            </div>

            <div className="p-6 bg-gharbar-light rounded-lg">
              <h2 className="font-semibold text-gharbar-dark mb-4">Permanent address</h2>
              <p className="text-sm">
                {profile.permanent_address_line1 || '-'}
                {profile.permanent_address_line2 && `, ${profile.permanent_address_line2}`}<br />
                {profile.permanent_city || '-'}, {profile.permanent_state || '-'} - {profile.permanent_pincode || '-'}
              </p>
            </div>

            <div className="p-6 bg-gharbar-light rounded-lg">
              <h2 className="font-semibold text-gharbar-dark mb-4">ID verification</h2>
              <p className="text-sm">{profile.id_type} - {profile.id_number}</p>
            </div>

            <div className="p-6 bg-gharbar-light rounded-lg">
              <h2 className="font-semibold text-gharbar-dark mb-4">Documents</h2>
              <div className="space-y-2 text-sm">
                {profile.college_id_url ? (
                  <a href={getDocumentUrl(profile.college_id_url)} target="_blank" rel="noopener noreferrer" className="text-gharbar-primary hover:underline">
                    View College ID
                  </a>
                ) : (
                  <p className="text-gray-500">College ID not uploaded</p>
                )}
                {profile.house_rent_agreement_url ? (
                  <a href={getDocumentUrl(profile.house_rent_agreement_url)} target="_blank" rel="noopener noreferrer" className="text-gharbar-primary hover:underline">
                    View House Rent Agreement
                  </a>
                ) : (
                  <p className="text-gray-500">House Rent Agreement not uploaded</p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={() => setEditing(true)}
              className="px-6 py-2 bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent"
            >
              Edit profile
            </button>
            <button
              type="button"
              disabled={syncingToCrm}
              onClick={async () => {
                if (!user) return
                setSyncingToCrm(true)
                setError('')
                setSuccess('')
                try {
                  const res = await fetch('/api/kyc/sync-to-crm', { method: 'POST' })
                  const data = await res.json()
                  if (res.ok && data.ok) setSuccess('CRM Contact updated with your latest profile and addresses.')
                  else setError(data?.error || 'Sync failed')
                } catch {
                  setError('Sync failed. Check your connection.')
                }
                setSyncingToCrm(false)
              }}
              className="px-6 py-2 border border-gharbar-dark text-gharbar-dark rounded-md hover:bg-gray-50 disabled:opacity-50"
            >
              {syncingToCrm ? 'Syncing…' : 'Sync to CRM'}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="p-4 bg-gharbar-light rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">Basic details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Full name</label>
                <input type="text" required value={form.full_name || ''} onChange={(e) => set('full_name', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Phone</label>
                <input type="tel" required value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Email</label>
                <input type="email" value={form.email || ''} onChange={(e) => set('email', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">College name</label>
                <input type="text" value={form.college_name || ''} onChange={(e) => set('college_name', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-gharbar-light rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">Delivery address</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Address line 1</label>
                <input type="text" required value={form.address_line1 || ''} onChange={(e) => set('address_line1', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Address line 2</label>
                <input type="text" value={form.address_line2 || ''} onChange={(e) => set('address_line2', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">City</label>
                  <input type="text" required value={form.city || ''} onChange={(e) => set('city', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">State</label>
                  <input type="text" required value={form.state || ''} onChange={(e) => set('state', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Pincode</label>
                  <input type="text" required maxLength={6} value={form.pincode || ''} onChange={(e) => set('pincode', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-gharbar-light rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">Permanent address</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Address line 1</label>
                <input type="text" value={form.permanent_address_line1 || ''} onChange={(e) => set('permanent_address_line1', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Address line 2</label>
                <input type="text" value={form.permanent_address_line2 || ''} onChange={(e) => set('permanent_address_line2', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">City</label>
                  <input type="text" value={form.permanent_city || ''} onChange={(e) => set('permanent_city', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">State</label>
                  <input type="text" value={form.permanent_state || ''} onChange={(e) => set('permanent_state', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Pincode</label>
                  <input type="text" maxLength={6} value={form.permanent_pincode || ''} onChange={(e) => set('permanent_pincode', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-gharbar-light rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">ID</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">ID type</label>
                <select value={form.id_type || 'aadhaar'} onChange={(e) => set('id_type', e.target.value)} className="w-full px-4 py-2 border rounded-md">
                  <option value="aadhaar">Aadhaar</option>
                  <option value="pan">PAN</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">ID number</label>
                <input type="text" value={form.id_number || ''} onChange={(e) => set('id_number', e.target.value)} className="w-full px-4 py-2 border rounded-md" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-gharbar-light rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">Documents (optional - upload to replace)</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">College ID</label>
                <input ref={collegeIdRef} type="file" accept="image/*,.pdf" onChange={(e) => setCollegeIdFile(e.target.files?.[0] || null)} className="hidden" />
                <button type="button" onClick={() => collegeIdRef.current?.click()} className="px-4 py-2 border border-gharbar-primary text-gharbar-primary rounded-md hover:bg-gharbar-primary/5">
                  {collegeIdFile ? collegeIdFile.name : profile.college_id_url ? 'Replace file' : 'Upload'}
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">House Rent Agreement</label>
                <input ref={houseRentRef} type="file" accept="image/*,.pdf" onChange={(e) => setHouseRentFile(e.target.files?.[0] || null)} className="hidden" />
                <button type="button" onClick={() => houseRentRef.current?.click()} className="px-4 py-2 border border-gharbar-primary text-gharbar-primary rounded-md hover:bg-gharbar-primary/5">
                  {houseRentFile ? houseRentFile.name : profile.house_rent_agreement_url ? 'Replace file' : 'Upload'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <button type="submit" disabled={saving} className="px-6 py-2 bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent disabled:opacity-50">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button type="button" onClick={() => { setEditing(false); setForm(profile); setCollegeIdFile(null); setHouseRentFile(null); setError(''); }} className="px-6 py-2 border border-gray-300 rounded-md hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
