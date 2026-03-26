'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'

interface Order {
  id: string
  order_number: string | null
  user_id: string
  kyc_status: string | null
  kyc_rejection_reason: string | null
  delivery_status: string | null
  created_at: string
  kyc_approved_at: string | null
  out_for_delivery_at: string | null
  delivery_completed_at: string | null
  pro_rata_paid_at: string | null
  zoho_sales_order_id?: string | null
  zoho_crm_deal_id?: string | null
  zoho_crm_contact_id?: string | null
  zoho_links?: { books_sales_order?: string; crm_deal?: string; crm_contact?: string }
}

export default function AdminOrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [syncingInventory, setSyncingInventory] = useState<string | null>(null)
  const [syncingCrm, setSyncingCrm] = useState<string | null>(null)
  const [editingKyc, setEditingKyc] = useState<string | null>(null)
  const [kycEdit, setKycEdit] = useState<Record<string, { status: string; reason: string }>>({})

  useEffect(() => {
    async function fetchOrders() {
      try {
        const res = await fetch('/api/admin/orders')
        if (res.ok) {
          const data = await res.json()
          setOrders(Array.isArray(data) ? data : [])
        }
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [])

  const markOutForDelivery = async (orderId: string) => {
    setUpdating(orderId)
    try {
      const res = await fetch('/api/admin/orders/' + orderId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ out_for_delivery_at: new Date().toISOString(), delivery_status: 'OUT_FOR_DELIVERY' }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...data } : o)))
      } else {
        alert(data?.error || 'Failed to mark out for delivery')
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setUpdating(null)
    }
  }

  const syncToZoho = async (orderId: string) => {
    setSyncing(orderId)
    try {
      const res = await fetch('/api/admin/zoho/sync-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId }),
      })
      const data = await res.json()
      if (res.ok) {
        alert('Order synced to Zoho Books')
      } else {
        alert(data?.error || 'Sync failed')
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setSyncing(null)
    }
  }

  const syncToZohoCrm = async (orderId: string) => {
    setSyncingCrm(orderId)
    try {
      const res = await fetch('/api/admin/zoho/sync-crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId }),
      })
      const text = await res.text()
      let data: { error?: string } = {}
      try {
        if (text) data = JSON.parse(text)
      } catch {
        data = { error: res.ok ? 'Invalid response' : text || `Sync failed (${res.status})` }
      }
      if (res.ok) {
        alert('Order synced to Zoho CRM')
      } else {
        const errMsg = data?.error || 'Sync failed'
        alert(errMsg.startsWith('Zoho CRM API') ? errMsg : `Sync to CRM failed: ${errMsg}`)
      }
    } catch (e) {
      const msg = (e as Error).message
      alert(msg || 'Sync to CRM failed. Check console or server logs for details.')
    } finally {
      setSyncingCrm(null)
    }
  }

  const syncToZohoInventory = async (orderId: string) => {
    setSyncingInventory(orderId)
    try {
      const res = await fetch('/api/admin/zoho/sync-inventory-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId }),
      })
      const data = await res.json()
      if (res.ok) {
        alert('Order synced to Zoho Inventory')
      } else {
        alert(data?.error || 'Sync failed')
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setSyncingInventory(null)
    }
  }

  const updateKycStatus = async (orderId: string) => {
    const edit = kycEdit[orderId]
    if (!edit) return
    setUpdating(orderId)
    try {
      const body: Record<string, unknown> = { kyc_status: edit.status }
      if (edit.status === 'REJECTED' && edit.reason?.trim()) body.kyc_rejection_reason = edit.reason.trim()
      else if (edit.status === 'APPROVED') body.kyc_approved_at = new Date().toISOString()
      const res = await fetch('/api/admin/orders/' + orderId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const data = await res.json()
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...data } : o)))
        setEditingKyc(null)
        setKycEdit((e) => {
          const next = { ...e }
          delete next[orderId]
          return next
        })
      } else {
        const err = await res.json()
        alert(err?.error || 'Update failed')
      }
    } finally {
      setUpdating(null)
    }
  }

  const markDelivered = async (orderId: string) => {
    setUpdating(orderId)
    try {
      const ts = new Date().toISOString()
      const res = await fetch('/api/admin/orders/' + orderId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delivery_completed_at: ts, delivery_status: 'DELIVERED' }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...data } : o)))
      } else {
        alert(data?.error || 'Failed to mark delivered')
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setUpdating(null)
    }
  }

  const markProRataPaid = async (orderId: string) => {
    setUpdating(orderId)
    try {
      const ts = new Date().toISOString()
      const res = await fetch('/api/admin/orders/' + orderId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pro_rata_paid_at: ts }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...data } : o)))
      } else {
        alert(data?.error || 'Failed to mark pro-rata paid')
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setUpdating(null)
    }
  }

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600">Please log in.</p>
        <Link href="/login" className="text-gharbar-primary font-medium hover:underline">Login</Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <Link href="/admin/kyc" className="text-sm text-gharbar-primary hover:underline mb-6 inline-block">
        ← Admin KYC
      </Link>
      <h1 className="text-2xl font-bold text-gharbar-dark mb-8">Admin – Orders</h1>

      {loading ? (
        <p className="text-gray-600">Loading...</p>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="p-4 border border-gray-200 rounded-lg bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-medium">{order.order_number || order.id.slice(0, 8)}</p>
                  <p className="text-sm text-gray-500">
                    KYC: {order.kyc_status} · {order.delivery_status || '–'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {editingKyc === order.id ? (
                    <>
                      <select
                        value={kycEdit[order.id]?.status ?? order.kyc_status ?? 'NOT_STARTED'}
                        onChange={(e) =>
                          setKycEdit((prev) => ({
                            ...prev,
                            [order.id]: { ...(prev[order.id] ?? { status: order.kyc_status ?? '', reason: order.kyc_rejection_reason ?? '' }), status: e.target.value },
                          }))
                        }
                        className="px-2 py-1 text-sm border rounded"
                      >
                        <option value="NOT_STARTED">Not started</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="APPROVED">Approved</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                      {(kycEdit[order.id]?.status ?? order.kyc_status) === 'REJECTED' && (
                        <input
                          type="text"
                          placeholder="Rejection reason"
                          value={kycEdit[order.id]?.reason ?? order.kyc_rejection_reason ?? ''}
                          onChange={(e) =>
                            setKycEdit((prev) => ({
                              ...prev,
                              [order.id]: { ...(prev[order.id] ?? { status: order.kyc_status ?? '', reason: '' }), reason: e.target.value },
                            }))
                          }
                          className="px-2 py-1 text-sm border rounded w-48"
                        />
                      )}
                      <button
                        onClick={() => updateKycStatus(order.id)}
                        disabled={!!updating}
                        className="px-2 py-1 text-sm bg-gharbar-primary text-white rounded hover:bg-gharbar-accent disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setEditingKyc(null)
                          setKycEdit((e) => {
                            const next = { ...e }
                            delete next[order.id]
                            return next
                          })
                        }}
                        className="px-2 py-1 text-sm border rounded hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingKyc(order.id)
                        setKycEdit((prev) => ({
                          ...prev,
                          [order.id]: { status: order.kyc_status ?? 'NOT_STARTED', reason: order.kyc_rejection_reason ?? '' },
                        }))
                      }}
                      className="px-2 py-1 text-sm border border-gharbar-primary text-gharbar-primary rounded hover:bg-gharbar-primary/5"
                    >
                      Edit KYC
                    </button>
                  )}
                </div>
              </div>
              {(order.zoho_links?.books_sales_order || order.zoho_links?.crm_deal || order.zoho_links?.crm_contact) && (
                <div className="flex flex-wrap gap-2 mt-2 text-sm">
                  {order.zoho_links.books_sales_order && (
                    <a
                      href={order.zoho_links.books_sales_order}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      Open in Zoho Books (Sales Order)
                    </a>
                  )}
                  {order.zoho_links.crm_deal && (
                    <a
                      href={order.zoho_links.crm_deal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-purple-600 hover:underline"
                    >
                      Open in Zoho CRM (Deal)
                    </a>
                  )}
                  {order.zoho_links.crm_contact && (
                    <a
                      href={order.zoho_links.crm_contact}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-600 hover:underline"
                    >
                      Open in Zoho CRM (Contact)
                    </a>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4 mt-3 pt-3 border-t border-gray-100">
                <div className="flex gap-2 flex-wrap items-center">
                  <button
                    onClick={() => syncToZoho(order.id)}
                    disabled={!!syncing}
                    className="px-3 py-1.5 text-sm border border-gharbar-primary text-gharbar-primary rounded hover:bg-gharbar-primary hover:text-white disabled:opacity-50"
                  >
                    {syncing === order.id ? 'Syncing…' : 'Sync to Books'}
                  </button>
                  <button
                    onClick={() => syncToZohoCrm(order.id)}
                    disabled={!!syncingCrm}
                    className="px-3 py-1.5 text-sm border border-purple-600 text-purple-600 rounded hover:bg-purple-600 hover:text-white disabled:opacity-50"
                  >
                    {syncingCrm === order.id ? 'Syncing…' : 'Sync to CRM'}
                  </button>
                  <button
                    onClick={() => syncToZohoInventory(order.id)}
                    disabled={!!syncingInventory}
                    className="px-3 py-1.5 text-sm border border-gray-600 text-gray-600 rounded hover:bg-gray-600 hover:text-white disabled:opacity-50"
                  >
                    {syncingInventory === order.id ? 'Syncing…' : 'Sync to Inventory'}
                  </button>
                  {order.kyc_status === 'APPROVED' && !order.out_for_delivery_at && (
                    <button
                      onClick={() => markOutForDelivery(order.id)}
                      disabled={!!updating}
                      className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                    >
                      Out for delivery
                    </button>
                  )}
                  {order.out_for_delivery_at && !order.delivery_completed_at && (
                    <button
                      onClick={() => markDelivered(order.id)}
                      disabled={!!updating}
                      className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                    >
                      Mark delivered
                    </button>
                  )}
                  {order.delivery_completed_at && !order.pro_rata_paid_at && (
                    <button
                      onClick={() => markProRataPaid(order.id)}
                      disabled={!!updating}
                      className="px-3 py-1.5 text-sm bg-amber-600 text-white rounded hover:bg-amber-700 disabled:opacity-50"
                    >
                      Pro-rata paid
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
