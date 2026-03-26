'use client'

export interface PricingRow {
  label: string
  value: string | number
  sublabel?: string
}

interface PricingBreakdownProps {
  title: string
  rows: PricingRow[]
  totalLabel: string
  totalValue: string | number
  highlightTotal?: boolean
  className?: string
}

export default function PricingBreakdown({
  title,
  rows,
  totalLabel,
  totalValue,
  highlightTotal = true,
  className = '',
}: PricingBreakdownProps) {
  return (
    <div className={`bg-white rounded-xl shadow-card border border-gray-100/80 p-5 sm:p-6 hover:shadow-card-subtle transition-shadow duration-300 ${className}`}>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
      <div className="space-y-3 text-sm">
        {rows.map((row, i) => (
          <div key={i} className="flex justify-between items-start gap-4">
            <div>
              <span className="text-gray-600">{row.label}</span>
              {row.sublabel && (
                <span className="block text-xs text-gray-500 mt-0.5">{row.sublabel}</span>
              )}
            </div>
            <span className="font-medium text-gray-900 shrink-0">₹{row.value}</span>
          </div>
        ))}
      </div>
      <div
        className={`flex justify-between items-center pt-4 mt-4 border-t border-gray-200 ${
          highlightTotal ? 'text-base font-semibold' : ''
        }`}
      >
        <span className="text-gray-900">{totalLabel}</span>
        <span
          className={
            highlightTotal
              ? 'text-xl font-bold text-primary'
              : 'font-semibold text-gray-900'
          }
        >
          ₹{totalValue}
        </span>
      </div>
    </div>
  )
}
