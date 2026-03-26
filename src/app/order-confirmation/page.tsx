'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Suspense } from 'react'
import ButtonLink from '@/components/ui/ButtonLink'
import Card from '@/components/ui/Card'

function OrderConfirmationContent() {
  const searchParams = useSearchParams()
  const orderId = searchParams.get('order')

  if (!orderId) {
    return (
      <div className="container-page py-20 text-center max-w-xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Order not found</h1>
        <p className="text-base text-gray-600 mb-8">No order ID in the URL.</p>
        <ButtonLink href="/products">Browse Products</ButtonLink>
      </div>
    )
  }

  return (
    <div className="container-page py-16 max-w-2xl mx-auto">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Order confirmed</h1>
        <p className="text-base text-gray-600">Your order has been placed.</p>
      </div>

      <Card className="mb-8">
        <p className="text-sm text-gray-600 mb-1">Order ID</p>
        <p className="font-mono font-semibold text-gray-900 text-lg">{orderId}</p>
        <p className="text-sm text-gray-500 mt-4">Save this ID for reference.</p>
      </Card>

      <Card className="mb-8 bg-amber-50 border-amber-200">
        <p className="font-semibold text-amber-900 mb-2">Complete KYC to proceed</p>
        <p className="text-sm text-amber-800 mb-4">
          KYC is mandatory to process delivery. Furnishing will be delivered within 24 hours after KYC approval.
        </p>
        <ButtonLink href={`/kyc?order=${orderId}`} className="bg-amber-600 hover:bg-amber-700">
          Complete KYC now
        </ButtonLink>
      </Card>

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <ButtonLink href="/products" variant="secondary" className="w-full sm:w-auto">
          Continue shopping
        </ButtonLink>
        <ButtonLink href="/portal/orders" variant="secondary" className="w-full sm:w-auto">
          View my orders
        </ButtonLink>
      </div>
    </div>
  )
}

export default function OrderConfirmationPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-gray-600">Loading...</div>}>
      <OrderConfirmationContent />
    </Suspense>
  )
}
