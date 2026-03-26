'use client'

interface CardProps {
  children: React.ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
}

export default function Card({ children, className = '', padding = 'md' }: CardProps) {
  return (
    <div
      className={`bg-white rounded-xl shadow-card border border-gray-100/80 hover:shadow-card-hover hover:border-gray-200/80 transition-all duration-300 ease-out ${paddingMap[padding]} ${className}`}
    >
      {children}
    </div>
  )
}
