'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'

interface KycOrder {
  id: string
  order_number: string
  user_id: string
  kyc_status: string | null
  kyc_rejection_reason: string | null
  zoho_crm_contact_id?: string | null
  zoho_crm_contact_url?: string | null
  user_email?: string
  profile?: {
    full_name: string
    phone: string
    email: string | null
    college_name: string | null
    address_line1: string
    city: string
    state: string
    pincode: string
    permanent_address_line1: string | null
    permanent_city: string | null
    id_type: string
    id_number: string
    college_id_url: string | null
    house_rent_agreement_url: string | null
    college_id_signed_url?: string | null
    house_rent_agreement_signed_url?: string | null
  }
}

export default function AdminKycPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<KycOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({})
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  useEffect(() => {
    async function fetchOrders() {
      try {
        const res = await fetch('/api/admin/kyc')
        if (!res.ok) return
        const data = await res.json()
        setOrders(Array.isArray(data) ? data : [])
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [])

  const handleApprove = async (orderId: string, userId: string) => {
    setActionLoading(userId)
    try {
      const res = await fetch('/api/admin/kyc/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId }),
      })
      const data = await res.json()
      if (res.ok) setOrders((prev) => prev.filter((o) => o.user_id !== userId))
      else alert(data?.error || 'Approve failed')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async (orderId: string, userId: string) => {
    const reason = rejectReason[orderId]
    if (!reason?.trim()) return
    setActionLoading(userId)
    try {
      const res = await fetch('/api/admin/kyc/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId, reason }),
      })
      const data = await res.json()
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.user_id !== userId))
        setRejectReason((r) => ({ ...r, [orderId]: '' }))
      } else alert(data?.error || 'Reject failed')
    } finally {
      setActionLoading(null)
    }
  }

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600">Please log in to access admin.</p>
        <Link href="/login" className="text-gharbar-primary font-medium hover:underline">Login</Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="flex gap-4 mb-6">
        <Link href="/admin" className="text-sm text-gharbar-primary hover:underline">
          ← Dashboard
        </Link>
        <Link href="/admin/orders" className="text-sm text-gharbar-primary hover:underline">
          Manage orders
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-gharbar-dark mb-8">Admin – KYC Review</h1>

      {loading ? (
        <p className="text-gray-600">Loading...</p>
      ) : orders.length === 0 ? (
        <p className="text-gray-600">No pending KYC submissions.</p>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => (
            <div key={order.id} className="p-6 border border-gray-200 rounded-lg bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-semibold text-gharbar-dark">Order {order.order_number}</h2>
                {order.zoho_crm_contact_url && (
                  <a
                    href={order.zoho_crm_contact_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-teal-600 hover:underline"
                  >
                    Open in Zoho CRM (Contact)
                  </a>
                )}
              </div>
              {order.profile && (
                <div className="space-y-2 text-sm mb-4">
                  <p><span className="text-gray-500">Name:</span> {order.profile.full_name}</p>
                  <p><span className="text-gray-500">Phone:</span> {order.profile.phone}</p>
                  <p><span className="text-gray-500">Email:</span> {order.profile.email || '-'}</p>
                  <p><span className="text-gray-500">College:</span> {order.profile.college_name || '-'}</p>
                  <p><span className="text-gray-500">Delivery:</span> {order.profile.address_line1}, {order.profile.city}, {order.profile.state} - {order.profile.pincode}</p>
                  <p><span className="text-gray-500">Permanent:</span> {order.profile.permanent_address_line1 || '-'}, {order.profile.permanent_city || '-'}</p>
                  <p><span className="text-gray-500">ID:</span> {order.profile.id_type} - {order.profile.id_number}</p>
                  {order.profile.college_id_url && (
                    <p>
                      <a href={order.profile.college_id_signed_url || order.profile.college_id_url} target="_blank" rel="noopener noreferrer" className="text-gharbar-primary hover:underline">
                        View College ID
                      </a>
                    </p>
                  )}
                  {order.profile.house_rent_agreement_url && (
                    <p>
                      <a href={order.profile.house_rent_agreement_signed_url || order.profile.house_rent_agreement_url} target="_blank" rel="noopener noreferrer" className="text-gharbar-primary hover:underline">
                        View House Rent Agreement
                      </a>
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-gray-600 mb-1">Rejection reason (if rejecting)</label>
                  <input
                    type="text"
                    value={rejectReason[order.id] || ''}
                    onChange={(e) => setRejectReason((r) => ({ ...r, [order.id]: e.target.value }))}
                    placeholder="Reason for rejection"
                    className="w-full px-4 py-2 border border-gray-200 rounded-md"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(order.id, order.user_id)}
                    disabled={!!actionLoading}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                  >
                    {actionLoading === order.user_id ? 'Processing…' : 'Approve'}
                  </button>
                  <button
                    onClick={() => handleReject(order.id, order.user_id)}
                    disabled={!!actionLoading || !rejectReason[order.id]?.trim()}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                  >
                    {actionLoading === order.user_id ? 'Processing…' : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
