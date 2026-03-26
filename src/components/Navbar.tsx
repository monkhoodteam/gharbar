'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { isAdminEmail } from '@/lib/supabaseAdmin'

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/products', label: 'Products' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/why-gharbar', label: 'Why Gharbar' },
  { href: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { totalItems } = useCart()
  const { user, loading: authLoading, signOut } = useAuth()
  const isAdmin = isAdminEmail(user?.email ?? undefined)
  const isOnAdminPage = pathname?.startsWith('/admin') ?? false

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100 shadow-sm">
      <div className="container-page">
        <div className="flex items-center justify-between h-14 md:h-16">
          <Link href="/" className="text-xl font-semibold text-gray-900">
            Gharbar
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-gray-600 hover:text-primary transition-colors duration-200"
              >
                {link.label}
              </Link>
            ))}
            {!authLoading ? (
              user ? (
                <div className="flex items-center gap-4">
                  {isOnAdminPage ? (
                    <Link href="/" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                      Back to site
                    </Link>
                  ) : (
                    <>
                      <Link href="/portal/dashboard" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                        Dashboard
                      </Link>
                      <Link href="/portal/profile" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                        Profile
                      </Link>
                      <Link href="/portal/orders" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                        My Orders
                      </Link>
                      {isAdmin && (
                        <Link href="/admin" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                          CMS
                        </Link>
                      )}
                    </>
                  )}
                  <span className="text-sm text-gray-600 truncate max-w-[120px]" title={user.email}>
                    {user.email}
                  </span>
                  <button
                    onClick={() => signOut()}
                    className="text-sm text-gray-600 hover:text-primary transition-colors duration-200"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <>
                  <Link href="/login" className="text-sm text-gray-600 hover:text-primary transition-colors duration-200">
                    Login
                  </Link>
                  <Link href="/signup" className="text-sm text-primary font-medium hover:underline">
                    Sign up
                  </Link>
                </>
              )
            ) : null}
            <Link
              href="/cart"
              className="relative p-2 text-gray-600 hover:text-primary transition"
              aria-label="Cart"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              {totalItems > 0 ? (
                <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center text-xs font-medium text-white bg-primary rounded-full">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              ) : null}
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Link href="/cart" className="relative p-2 text-gray-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              {totalItems > 0 ? (
                <span className="absolute top-0 right-0 w-4 h-4 flex items-center justify-center text-xs font-medium text-white bg-primary rounded-full">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              ) : null}
            </Link>
            <button
              onClick={() => setOpen(!open)}
              className="md:hidden p-2 text-gray-600"
              aria-label="Menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {open ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {open ? (
          <div className="md:hidden py-4 border-t border-gray-100">
            <div className="flex flex-col gap-2">
              <Link href="/cart" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">
                Cart {totalItems > 0 ? `(${totalItems})` : ''}
              </Link>
              {!authLoading && (user ? (
                <>
                  {isOnAdminPage ? (
                    <Link href="/" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">Back to site</Link>
                  ) : (
                    <>
                      <Link href="/portal/dashboard" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">Dashboard</Link>
                      <Link href="/portal/profile" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">Profile</Link>
                      <Link href="/portal/orders" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">My Orders</Link>
                      {isAdmin && (
                        <Link href="/admin" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">CMS</Link>
                      )}
                    </>
                  )}
                  <span className="py-2 text-gray-600 text-sm truncate">{user.email}</span>
                  <button onClick={() => { signOut(); setOpen(false); }} className="py-2 text-left text-gray-600 hover:text-primary">
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">Login</Link>
                  <Link href="/signup" onClick={() => setOpen(false)} className="py-2 text-gray-600 hover:text-primary">Sign up</Link>
                </>
              ))}
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="py-2 text-gray-600 hover:text-primary"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </nav>
  )
}
