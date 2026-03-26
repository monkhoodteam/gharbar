'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { isAdminEmail } from '@/lib/supabaseAdmin'

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/kyc', label: 'KYC Review' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/zoho', label: 'Zoho Books' },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user } = useAuth()

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Please log in to access the CMS.</p>
          <Link href="/login?redirect=/admin" className="text-gharbar-primary font-medium hover:underline">
            Login
          </Link>
        </div>
      </div>
    )
  }

  if (!isAdminEmail(user.email ?? undefined)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">You do not have access to the admin CMS.</p>
          <Link href="/" className="text-gharbar-primary font-medium hover:underline">
            Return to site
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-56 bg-white border-r border-gray-200 shrink-0 flex flex-col min-h-screen">
        <div className="p-4 border-b border-gray-200">
          <Link href="/admin" className="font-bold text-gharbar-dark">
            Gharbar CMS
          </Link>
        </div>
        <nav className="p-2 flex-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`block px-3 py-2 rounded-md text-sm font-medium transition ${
                pathname === item.href
                  ? 'bg-gharbar-primary text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-200">
          <Link href="/" className="text-sm text-gray-500 hover:text-gharbar-primary">
            ← Back to site
          </Link>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  )
}
