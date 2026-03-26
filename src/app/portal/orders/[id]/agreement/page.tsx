'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  getAgreementByOrderId,
  createAgreementPlaceholder,
  signAgreement,
  formatAgreementText,
  RENTAL_TERMS,
  isAgreementEligible,
  type AgreementData,
} from '@/lib/rentalAgreement'
import { getKycStatus } from '@/lib/kyc'
import { generateAgreementPdf } from '@/lib/agreementPdf'

function isOrderNumber(id: string): boolean {
  return /^GHB-\d{4}-[A-Z0-9]{4}$/.test(id)
}

export default function AgreementPage() {
  const params = useParams()
  const id = params.id as string
  const { user } = useAuth()
  const [agreement, setAgreement] = useState<{ status: string } | null>(null)
  const [order, setOrder] = useState<{ id: string; order_number: string; delivery_status: string | null; delivery_completed_at: string | null; pro_rata_paid_at: string | null; total_monthly_rent: number; security_deposit: number; delivery_date: string; order_items: { product_name: string; monthly_rent: number; quantity: number; subtotal: number }[] } | null>(null)
  const [profile, setProfile] = useState<{ full_name: string; email: string | null; address_line1: string; city: string; state: string; pincode: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [agreed, setAgreed] = useState(false)
  const [signing, setSigning] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user || !id) return
    const uid = user.id

    async function load() {
      const query = supabase.from('orders').select('*').eq('user_id', uid)
      const { data: orderData, error: orderErr } = await (
        isOrderNumber(id) ? query.eq('order_number', id) : query.eq('id', id)
      ).single()

      if (orderErr || !orderData) {
        setLoading(false)
        return
      }

      const { data: items } = await supabase
        .from('order_items')
        .select('product_name, monthly_rent, quantity, subtotal')
        .eq('order_id', orderData.id)

      setOrder({ ...orderData, order_items: items || [] })

      const p = await getKycStatus(uid)
      setProfile(p ? {
        full_name: p.full_name,
        email: p.email,
        address_line1: p.address_line1,
        city: p.city,
        state: p.state,
        pincode: p.pincode,
      } : null)

      let ag = await getAgreementByOrderId(orderData.id, uid)
      if (!ag) {
        const created = await createAgreementPlaceholder(orderData.id, uid)
        ag = created.data || null
      }
      setAgreement(ag)
      setLoading(false)
    }

    load()
  }, [user, id])

  const agreementData: AgreementData | null = order && profile ? {
    customerName: profile.full_name,
    customerEmail: profile.email || user?.email || '',
    deliveryAddress: profile ? `${profile.address_line1}, ${profile.city}, ${profile.state} - ${profile.pincode}` : 'As per order',
    items: order.order_items.map((i) => ({
      name: i.product_name,
      rent: i.monthly_rent,
      qty: i.quantity,
      subtotal: i.subtotal,
    })),
    totalMonthlyRent: order.total_monthly_rent,
    securityDeposit: order.security_deposit,
    rentalStartDate: new Date(order.delivery_date).toLocaleDateString(),
    monthlyDueDate: new Date(order.delivery_date).getDate(),
    tenureMonths: 12,
  } : null

  const eligible = order ? isAgreementEligible(order) : false

  const handleSign = useCallback(async () => {
    if (!user || !order || !agreed || agreement?.status === 'SIGNED') return

    setSigning(true)
    setError('')

    try {
      const res = await fetch('https://api.ipify.org?format=json')
      const json = await res.json()
      const ip = json.ip || 'unknown'

      const { error: err } = await signAgreement(order.id, user.id, ip)
      if (err) {
        setError(err)
        setSigning(false)
        return
      }

      setAgreement({ status: 'SIGNED' })
      if (agreementData) {
        generateAgreementPdf(agreementData, order.order_number || order.id)
      }
    } catch {
      setError('Failed to sign')
    }
    setSigning(false)
  }, [user, order, agreed, agreement?.status, agreementData])

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600">Please log in.</p>
        <Link href="/login" className="text-gharbar-primary font-medium hover:underline">Login</Link>
      </div>
    )
  }

  if (loading) return <div className="max-w-2xl mx-auto px-4 py-16">Loading...</div>

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Order not found</h1>
        <Link href="/portal/orders" className="text-gharbar-primary font-medium hover:underline">Back to orders</Link>
      </div>
    )
  }

  if (!eligible) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Rental Agreement</h1>
        <p className="text-amber-800 bg-amber-50 p-4 rounded-lg mb-6">
          The rental agreement can be signed only after delivery and payment of pro-rata rent (rent till month-end) + GST. Please pay the pro-rata amount at delivery; once payment is confirmed, you can sign the agreement here.
        </p>
        <Link href={`/portal/orders/${id}`} className="text-gharbar-primary hover:underline">← Back to order</Link>
      </div>
    )
  }

  if (agreement?.status === 'SIGNED') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Agreement signed</h1>
        <p className="text-gray-600 mb-6">You have signed the rental agreement.</p>
        {agreementData && (
          <button
            onClick={() => generateAgreementPdf(agreementData, order!.order_number || order!.id)}
            className="mb-4 px-4 py-2 bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent"
          >
            Download PDF
          </button>
        )}
        <br />
        <Link href={`/portal/orders/${id}`} className="text-gharbar-primary hover:underline">← Back to order</Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Link href={`/portal/orders/${id}`} className="text-sm text-gharbar-primary hover:underline mb-6 inline-block">
        ← Back to order
      </Link>
      <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Rental Agreement</h1>
      <p className="text-gray-600 mb-6">Please read and accept the agreement before signing.</p>

      <div className="border border-gray-200 rounded-lg p-6 mb-6 max-h-96 overflow-y-auto bg-gharbar-light">
        <pre className="text-sm whitespace-pre-wrap font-sans">{agreementData ? formatAgreementText(agreementData) : 'Loading...'}</pre>
        <div className="mt-6">
          <h3 className="font-semibold text-gharbar-dark mb-2">Terms & Conditions</h3>
          <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
            {RENTAL_TERMS.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        </div>
      </div>

      <label className="flex items-start gap-3 mb-6 cursor-pointer">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-1"
        />
        <span>I have read and agree to the Terms & Conditions.</span>
      </label>

      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

      <button
        onClick={handleSign}
        disabled={!agreed || signing}
        className="w-full px-6 py-3 bg-gharbar-primary text-white font-medium rounded-md hover:bg-gharbar-accent disabled:opacity-50"
      >
        {signing ? 'Signing...' : 'Sign Agreement'}
      </button>
    </div>
  )
}
