'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import ButtonLink from '@/components/ui/ButtonLink'
import Card from '@/components/ui/Card'
import PricingBreakdown from '@/components/ui/PricingBreakdown'

function formatDateForInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export default function CartPage() {
  const {
    items,
    deliveryDate,
    setDeliveryDate,
    getMinDeliveryDate,
    getMaxDeliveryDate,
    updateQuantity,
    removeFromCart,
    clearCart,
    getTotals,
  } = useCart()
  const { user } = useAuth()
  const router = useRouter()
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [contactDetails, setContactDetails] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    altPhone: '',
    email: user?.email ?? '',
    college: '',
    addressLine1: '',
    city: '',
    state: '',
    pincode: '',
  })
  useEffect(() => {
    if (user?.email) setContactDetails((prev) => ({ ...prev, email: user.email ?? '' }))
  }, [user?.email])

  const totals = useMemo(() => getTotals(), [getTotals])
  const minDate = getMinDeliveryDate()
  const maxDate = getMaxDeliveryDate()

  useEffect(() => {
    if (deliveryDate < minDate) setDeliveryDate(minDate)
    if (deliveryDate > maxDate) setDeliveryDate(maxDate)
  }, [deliveryDate, minDate, maxDate, setDeliveryDate])

  const handleDeliveryDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    if (value) setDeliveryDate(new Date(value))
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Your Cart</h1>
        <p className="text-base text-gray-600 mb-8">No items yet. Add products from the Products page.</p>
        <ButtonLink href="/products">Browse Products</ButtonLink>
      </div>
    )
  }

  return (
    <div className="container-page py-12 sm:py-14 lg:py-16 max-w-4xl">
      <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-8 sm:mb-10">Your Cart</h1>

      {/* Contact details */}
      <Card className="mb-6 sm:mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-5">Contact details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <div>
            <label htmlFor="checkout-first-name" className="label-base">First name *</label>
            <input
              id="checkout-first-name"
              type="text"
              required
              value={contactDetails.firstName}
              onChange={(e) => setContactDetails((p) => ({ ...p, firstName: e.target.value }))}
              placeholder="First name"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-last-name" className="label-base">Last name *</label>
            <input
              id="checkout-last-name"
              type="text"
              required
              value={contactDetails.lastName}
              onChange={(e) => setContactDetails((p) => ({ ...p, lastName: e.target.value }))}
              placeholder="Last name"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-phone" className="label-base">Phone *</label>
            <input
              id="checkout-phone"
              type="tel"
              required
              value={contactDetails.phone}
              onChange={(e) => setContactDetails((p) => ({ ...p, phone: e.target.value }))}
              placeholder="10-digit mobile"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-alt-phone" className="label-base">Alt Phone</label>
            <input
              id="checkout-alt-phone"
              type="tel"
              value={contactDetails.altPhone}
              onChange={(e) => setContactDetails((p) => ({ ...p, altPhone: e.target.value }))}
              placeholder="Alternate number"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-email" className="label-base">Email *</label>
            <input
              id="checkout-email"
              type="email"
              required
              value={contactDetails.email}
              onChange={(e) => setContactDetails((p) => ({ ...p, email: e.target.value }))}
              placeholder="Email"
              className="input-base"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="checkout-college" className="label-base">College</label>
            <input
              id="checkout-college"
              type="text"
              value={contactDetails.college}
              onChange={(e) => setContactDetails((p) => ({ ...p, college: e.target.value }))}
              placeholder="College name"
              className="input-base"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="checkout-address" className="label-base">Shipping address *</label>
            <input
              id="checkout-address"
              type="text"
              required
              value={contactDetails.addressLine1}
              onChange={(e) => setContactDetails((p) => ({ ...p, addressLine1: e.target.value }))}
              placeholder="Street, area, building"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-city" className="label-base">City *</label>
            <input
              id="checkout-city"
              type="text"
              required
              value={contactDetails.city}
              onChange={(e) => setContactDetails((p) => ({ ...p, city: e.target.value }))}
              placeholder="City"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-state" className="label-base">State *</label>
            <input
              id="checkout-state"
              type="text"
              required
              value={contactDetails.state}
              onChange={(e) => setContactDetails((p) => ({ ...p, state: e.target.value }))}
              placeholder="State"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="checkout-pincode" className="label-base">Pincode *</label>
            <input
              id="checkout-pincode"
              type="text"
              required
              value={contactDetails.pincode}
              onChange={(e) => setContactDetails((p) => ({ ...p, pincode: e.target.value }))}
              placeholder="Pincode"
              className="input-base"
            />
          </div>
        </div>
      </Card>

      {/* Delivery date */}
      <Card className="mb-6 sm:mb-8">
        <label htmlFor="delivery-date" className="label-base">
          Preferred delivery date
        </label>
        <p className="text-xs text-gray-500 mb-3">
          Earliest: {formatDateForInput(minDate)} · Latest: {formatDateForInput(maxDate)} (order date + 2 to + 15 days)
        </p>
        <input
          id="delivery-date"
          type="date"
          value={formatDateForInput(deliveryDate)}
          min={formatDateForInput(minDate)}
          max={formatDateForInput(maxDate)}
          onChange={handleDeliveryDateChange}
          className="input-base max-w-xs"
        />
      </Card>

      {/* Cart items */}
      <div className="space-y-3 sm:space-y-4 mb-8 sm:mb-10">
        {items.map((item) => (
          <Card key={item.id} padding="md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-gray-900">{item.name}</h3>
                <p className="text-sm text-gray-600 mt-0.5">
                  ₹{item.price}/month × {item.quantity}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition"
                    aria-label="Decrease"
                  >
                    −
                  </button>
                  <span className="min-w-[1.5rem] text-center font-medium text-gray-900">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition"
                    aria-label="Increase"
                  >
                    +
                  </button>
                </div>
                <p className="font-semibold text-primary w-24 text-right">₹{item.price * item.quantity}/mo</p>
                <button
                  onClick={() => removeFromCart(item.id)}
                  className="text-sm text-gray-500 hover:text-red-600 transition"
                >
                  Remove
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Pricing breakdown */}
      <div className="space-y-6">
        <PricingBreakdown
          title="Rent summary"
          rows={[{ label: 'Total monthly rent', value: `${totals.totalMonthlyRent}/month` }]}
          totalLabel="Total monthly rent"
          totalValue={`${totals.totalMonthlyRent}/month`}
          highlightTotal={false}
        />

        <PricingBreakdown
          title="A) Payable now (online)"
          rows={[
            { label: 'Security deposit', value: totals.securityDeposit, sublabel: 'Refundable · No GST' },
            { label: 'Delivery charges', value: totals.deliveryCharge },
            { label: 'GST @ 18% on delivery', value: totals.deliveryGst },
          ]}
          totalLabel="Total payable now"
          totalValue={totals.payableNowTotal}
          highlightTotal
        />

        <PricingBreakdown
          title="B) Payable at delivery"
          rows={[
            {
              label: 'Pro-rata rent (till month end)',
              value: totals.proRataRent,
              sublabel: `${totals.proRataRemainingDays} of ${totals.proRataTotalDays} days`,
            },
            { label: 'GST @ 18% on rent', value: totals.proRataGst },
          ]}
          totalLabel="Total at delivery"
          totalValue={totals.proRataTotal}
          highlightTotal={false}
        />

        {checkoutError && (
          <p className="text-sm text-red-600 bg-red-50 p-4 rounded-lg border border-red-100">{checkoutError}</p>
        )}

        <Button
          className="w-full py-3.5"
          disabled={checkoutLoading || !user}
          onClick={async () => {
            if (!user) {
              router.push('/login?redirect=/cart')
              return
            }
            const { firstName, lastName, phone, email, addressLine1, city, state, pincode } = contactDetails
            if (!firstName?.trim() || !lastName?.trim() || !phone?.trim() || !email?.trim() || !addressLine1?.trim() || !city?.trim() || !state?.trim() || !pincode?.trim()) {
              setCheckoutError('Please fill all required contact fields (First name, Last name, Phone, Email, Shipping address, City, State, Pincode).')
              return
            }
            setCheckoutError('')
            setCheckoutLoading(true)
            const res = await fetch('/api/checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                items,
                totals,
                deliveryDate: deliveryDate.toISOString(),
                contact: {
                  firstName: firstName.trim(),
                  lastName: lastName.trim(),
                  phone: phone.trim(),
                  altPhone: contactDetails.altPhone?.trim() || undefined,
                  email: email.trim(),
                  college: contactDetails.college?.trim() || undefined,
                  addressLine1: addressLine1.trim(),
                  city: city.trim(),
                  state: state.trim(),
                  pincode: pincode.trim(),
                },
              }),
            })
            const result = await res.json()
            setCheckoutLoading(false)
            if (!res.ok) {
              setCheckoutError(result.error || 'Checkout failed')
              return
            }
            clearCart()
            router.push(`/order-confirmation?order=${result.orderNumber}`)
          }}
        >
          {checkoutLoading ? 'Placing order...' : `Proceed to Checkout (Pay ₹${totals.payableNowTotal} now)`}
        </Button>
      </div>
    </div>
  )
}
