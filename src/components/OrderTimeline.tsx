'use client'

import Link from 'next/link'

type KycStatus = 'NOT_STARTED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'

interface OrderTimelineProps {
  orderId: string
  orderNumber: string | null
  createdAt: string
  kycStatus?: KycStatus | null
  kycApprovedAt?: string | null
  outForDeliveryAt?: string | null
  deliveryCompletedAt?: string | null
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z" clipRule="evenodd" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
    </svg>
  )
}

function getKycState(kycStatus: KycStatus | null | undefined) {
  const status = kycStatus || 'NOT_STARTED'

  switch (status) {
    case 'NOT_STARTED':
      return { state: 'NOT_STARTED' as const, color: '#9CA3AF' }
    case 'REJECTED':
      return { state: 'REJECTED' as const, color: '#9CA3AF' }
    case 'SUBMITTED':
      return { state: 'SUBMITTED' as const, color: '#F59E0B' }
    case 'APPROVED':
      return { state: 'APPROVED' as const, color: '#16A34A' }
    default:
      return { state: 'NOT_STARTED' as const, color: '#9CA3AF' }
  }
}

export default function OrderTimeline({
  orderId,
  orderNumber,
  createdAt,
  kycStatus,
  kycApprovedAt,
  outForDeliveryAt,
  deliveryCompletedAt,
}: OrderTimelineProps) {
  const kycState = getKycState(kycStatus)
  const kycVerified = kycStatus === 'APPROVED'
  const step2Completed = kycVerified
  const step3Completed = !!outForDeliveryAt
  const step4Completed = !!deliveryCompletedAt

  const step1 = { label: 'Items booked', completed: true, timestamp: createdAt }
  const step2 = { label: 'KYC', completed: step2Completed, timestamp: kycApprovedAt }
  const step3 = { label: 'Out for delivery', completed: step3Completed, timestamp: outForDeliveryAt, disabled: !kycVerified }
  const step4 = { label: 'Delivered', completed: step4Completed, timestamp: deliveryCompletedAt, disabled: !step3Completed }

  const steps = [step1, step2, step3, step4]

  return (
    <div className="p-4 bg-white border border-gray-200 rounded-lg">
      <h2 className="font-semibold text-gharbar-dark mb-4">Order timeline</h2>
      <div className="relative pl-1" role="list" aria-label="Order progress">
        <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gray-200" aria-hidden="true" />

        {/* Step 1: Items booked */}
        <div className="relative flex gap-4 pb-6" role="listitem">
          <div className="relative z-10 shrink-0">
            <div className="w-4 h-4 rounded-full border-2 bg-gharbar-primary border-gharbar-primary" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0 -mt-0.5">
            <p className="font-medium text-gharbar-dark">{step1.label}</p>
            <p className="text-sm text-gray-500 mt-0.5">{formatDateTime(step1.timestamp)}</p>
          </div>
        </div>

        {/* Step 2: KYC (single step with internal states) */}
        <div className="relative flex gap-4 pb-6" role="listitem">
          <div className="relative z-10 shrink-0">
            <div
              className="w-4 h-4 rounded-full border-2 flex items-center justify-center"
              style={{ backgroundColor: kycState.color, borderColor: kycState.color }}
              aria-hidden="true"
            >
              {kycState.state === 'APPROVED' && (
                <CheckIcon className="w-2.5 h-2.5 text-white" />
              )}
            </div>
          </div>
          <div className="flex-1 min-w-0 -mt-0.5">
            {kycState.state === 'NOT_STARTED' && (
              <>
                <p className="font-medium text-[#9CA3AF]">KYC not started</p>
                <p className="text-sm text-gray-500 mt-0.5">
                  <Link
                    href={`/kyc?order=${orderNumber || orderId}`}
                    className="text-gharbar-primary font-medium hover:underline"
                  >
                    Complete KYC
                  </Link>
                </p>
              </>
            )}
            {kycState.state === 'REJECTED' && (
              <>
                <p className="font-medium text-[#9CA3AF]">KYC rejected</p>
                <p className="text-sm text-gray-500 mt-0.5">
                  <Link
                    href={`/kyc?order=${orderNumber || orderId}`}
                    className="text-gharbar-primary font-medium hover:underline"
                  >
                    Re-submit KYC
                  </Link>
                </p>
              </>
            )}
            {kycState.state === 'SUBMITTED' && (
              <>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-[#F59E0B]">KYC submitted</p>
                  <ClockIcon className="w-4 h-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
                </div>
                <p className="text-sm text-gray-500 mt-0.5">Verification in progress</p>
              </>
            )}
            {kycState.state === 'APPROVED' && (
              <>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-[#16A34A]">KYC verified</p>
                  <CheckIcon className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                </div>
                {step2.timestamp && (
                  <p className="text-sm text-gray-500 mt-0.5">{formatDateTime(step2.timestamp)}</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Step 3: Out for delivery */}
        <div className="relative flex gap-4 pb-6" role="listitem">
          <div className="relative z-10 shrink-0">
            <div
              className={`w-4 h-4 rounded-full border-2 ${
                step3Completed ? 'bg-gharbar-primary border-gharbar-primary' : 'bg-white border-gray-300'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="flex-1 min-w-0 -mt-0.5">
            <p className={`font-medium ${step3Completed ? 'text-gharbar-dark' : step3.disabled ? 'text-gray-400' : 'text-gharbar-dark'}`}>
              {step3.label}
            </p>
            {step3.timestamp ? (
              <p className="text-sm text-gray-500 mt-0.5">{formatDateTime(step3.timestamp)}</p>
            ) : (
              <p className="text-sm text-gray-400 mt-0.5">
                {step3.disabled ? 'Complete KYC to enable delivery' : 'Pending'}
              </p>
            )}
          </div>
        </div>

        {/* Step 4: Delivered */}
        <div className="relative flex gap-4 last:pb-0" role="listitem">
          <div className="relative z-10 shrink-0">
            <div
              className={`w-4 h-4 rounded-full border-2 ${
                step4Completed ? 'bg-gharbar-primary border-gharbar-primary' : 'bg-white border-gray-300'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="flex-1 min-w-0 -mt-0.5">
            <p className={`font-medium ${step4Completed ? 'text-gharbar-dark' : 'text-gray-400'}`}>
              {step4.label}
            </p>
            {step4.timestamp ? (
              <p className="text-sm text-gray-500 mt-0.5">{formatDateTime(step4.timestamp)}</p>
            ) : (
              <p className="text-sm text-gray-400 mt-0.5">
                {step4.disabled ? 'Pending' : 'Pending'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
