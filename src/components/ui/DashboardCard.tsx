'use client'

interface DashboardCardProps {
  title: string
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}

export default function DashboardCard({ title, children, action, className = '' }: DashboardCardProps) {
  return (
    <div
      className={`bg-white rounded-xl shadow-card border border-gray-100/80 p-5 sm:p-6 hover:shadow-card-hover hover:border-gray-200/80 transition-all duration-300 ease-out ${className}`}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}
