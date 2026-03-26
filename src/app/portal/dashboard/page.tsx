'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { getKycStatus } from '@/lib/kyc'
import { supabase } from '@/lib/supabase'
import ButtonLink from '@/components/ui/ButtonLink'
import DashboardCard from '@/components/ui/DashboardCard'
import StatusBadge from '@/components/ui/StatusBadge'

export default function DashboardPage() {
  const { user } = useAuth()
  const [kycProfile, setKycProfile] = useState<{ status: string } | null>(null)
  const [orders, setOrders] = useState<{ id: string; order_number: string; kyc_status: string | null; delivery_status: string | null; delivery_date: string; total_monthly_rent: number }[]>([])
  const [agreements, setAgreements] = useState<{ order_id: string; status: string; signed_at: string | null }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const uid = user.id
    async function load() {
      const profile = await getKycStatus(uid)
      setKycProfile(profile)
      const { data: ordersData } = await supabase
        .from('orders')
        .select('id, order_number, kyc_status, delivery_status, delivery_date, total_monthly_rent')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
      setOrders(ordersData || [])
      if (ordersData?.length) {
        const { data: agData } = await supabase
          .from('rental_agreements')
          .select('order_id, status, signed_at')
          .eq('user_id', uid)
          .in('order_id', ordersData.map((o) => o.id))
        setAgreements(agData || [])
      }
      setLoading(false)
    }
    load()
  }, [user])

  if (!user) {
    return (
      <div className="container-page py-20 text-center max-w-xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Dashboard</h1>
        <p className="text-base text-gray-600 mb-8">Please log in.</p>
        <ButtonLink href="/login?redirect=/portal/dashboard">Login</ButtonLink>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="container-page py-20">
        <p className="text-gray-600">Loading...</p>
      </div>
    )
  }

  const kycStatus = kycProfile?.status || 'none'
  const kycBadgeVariant = kycStatus === 'verified' ? 'success' : kycStatus === 'rejected' ? 'error' : kycStatus === 'pending' ? 'warning' : 'neutral'
  const kycLabel = kycStatus === 'verified' ? 'Verified' : kycStatus === 'rejected' ? 'Rejected' : kycStatus === 'pending' ? 'Pending' : 'Not submitted'

  return (
    <div className="container-page py-14 max-w-4xl">
      <h1 className="text-4xl font-bold text-gray-900 mb-10">My Dashboard</h1>

      <DashboardCard title="KYC & Profile" className="mb-8">
        <p className="text-base text-gray-600 mb-4">
          Status: <StatusBadge variant={kycBadgeVariant}>{kycLabel}</StatusBadge>
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/portal/profile" variant="secondary">
            {kycProfile ? 'View & manage profile' : 'Create profile'}
          </ButtonLink>
          {(kycStatus === 'none' || kycStatus === 'rejected') && (
            <ButtonLink href="/kyc">
              {kycStatus === 'rejected' ? 'Re-submit KYC' : 'Complete KYC'}
            </ButtonLink>
          )}
        </div>
      </DashboardCard>

      <DashboardCard title="My Orders" className="mb-8">
        {orders.length === 0 ? (
          <p className="text-base text-gray-600">No orders yet.</p>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const ag = agreements.find((a) => a.order_id === order.id)
              const orderHref = `/portal/orders/${order.order_number || order.id}`
              return (
                <div
                  key={order.id}
                  className="p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-card transition-all"
                >
                  <Link href={orderHref} className="block">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-mono text-sm text-gray-500">{order.order_number || order.id.slice(0, 8)}</p>
                        <p className="font-semibold text-gray-900 mt-0.5">₹{order.total_monthly_rent}/mo</p>
                        <p className="text-sm text-gray-500 mt-1">
                          KYC: {order.kyc_status || 'NOT_STARTED'} · Delivery: {new Date(order.delivery_date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </Link>
                  <div className="mt-3 flex gap-4">
                    {(order.kyc_status === 'NOT_STARTED' || order.kyc_status === 'REJECTED') && (
                      <Link href={`/kyc?order=${order.order_number || order.id}`} className="text-sm text-amber-600 hover:underline font-medium">
                        Complete KYC
                      </Link>
                    )}
                    {ag?.status === 'SIGNED' && (
                      <Link href={`${orderHref}/agreement`} className="text-sm text-primary hover:underline font-medium">
                        View agreement
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </DashboardCard>

      <div className="flex flex-wrap gap-6">
        <Link href="/portal/orders" className="text-primary font-medium hover:underline">
          View all orders →
        </Link>
        <Link href="/products" className="text-primary font-medium hover:underline">
          Browse products →
        </Link>
      </div>
    </div>
  )
}
