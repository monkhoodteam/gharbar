'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'

type Variant = 'primary' | 'secondary'

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className'> {
  variant?: Variant
  children: React.ReactNode
  className?: string
}

const variantStyles: Record<Variant, string> = {
  primary:
    'inline-flex justify-center items-center bg-primary text-white rounded-lg px-6 py-3 font-medium hover:bg-primary-hover active:scale-[0.98] transition-all duration-200 ease-out shadow-sm hover:shadow-md cursor-pointer no-underline',
  secondary:
    'inline-flex justify-center items-center border border-gray-300 bg-white text-gray-700 rounded-lg px-6 py-3 font-medium hover:bg-gray-50 hover:border-gray-400/50 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer no-underline',
}

export default function ButtonLink({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={`${variantStyles[variant]} disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </Link>
  )
}
