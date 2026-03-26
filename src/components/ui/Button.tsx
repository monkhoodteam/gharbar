'use client'

import { ButtonHTMLAttributes, forwardRef } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  children: React.ReactNode
  className?: string
}

const variantStyles: Record<Variant, string> = {
  primary:
    'bg-primary text-white rounded-lg px-6 py-3 font-medium hover:bg-primary-hover active:scale-[0.98] transition-all duration-200 ease-out shadow-sm hover:shadow-md',
  secondary:
    'border border-gray-300 bg-white text-gray-700 rounded-lg px-6 py-3 font-medium hover:bg-gray-50 hover:border-gray-400/50 active:scale-[0.98] transition-all duration-200 ease-out',
  ghost:
    'text-gray-700 rounded-lg px-4 py-2 font-medium hover:bg-gray-100 transition-colors duration-200',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', className = '', children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={`${variantStyles[variant]} disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
)
Button.displayName = 'Button'

export default Button
