'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    pendingKyc: 0,
    customers: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      try {
        const [productsRes, ordersRes, kycRes, usersRes] = await Promise.all([
          fetch('/api/admin/stats/products'),
          fetch('/api/admin/stats/orders'),
          fetch('/api/admin/stats/kyc-pending'),
          fetch('/api/admin/stats/customers'),
        ])
        const [productsData, ordersData, kycData, usersData] = await Promise.all([
          productsRes.json(),
          ordersRes.json(),
          kycRes.json(),
          usersRes.json(),
        ])
        setStats({
          products: productsData.count ?? 0,
          orders: ordersData.count ?? 0,
          pendingKyc: kycData.count ?? 0,
          customers: usersData.count ?? 0,
        })
      } catch {
        setStats({ products: 0, orders: 0, pendingKyc: 0, customers: 0 })
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gharbar-dark mb-8">Dashboard</h1>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link href="/admin/products" className="p-6 bg-white rounded-lg border border-gray-200 hover:border-gharbar-primary/30 transition">
            <p className="text-sm text-gray-500 mb-1">Products</p>
            <p className="text-2xl font-bold text-gharbar-dark">{stats.products}</p>
          </Link>
          <Link href="/admin/orders" className="p-6 bg-white rounded-lg border border-gray-200 hover:border-gharbar-primary/30 transition">
            <p className="text-sm text-gray-500 mb-1">Total orders</p>
            <p className="text-2xl font-bold text-gharbar-dark">{stats.orders}</p>
          </Link>
          <Link href="/admin/kyc" className="p-6 bg-white rounded-lg border border-gray-200 hover:border-gharbar-primary/30 transition">
            <p className="text-sm text-gray-500 mb-1">Pending KYC</p>
            <p className="text-2xl font-bold text-amber-600">{stats.pendingKyc}</p>
          </Link>
          <Link href="/admin/customers" className="p-6 bg-white rounded-lg border border-gray-200 hover:border-gharbar-primary/30 transition">
            <p className="text-sm text-gray-500 mb-1">Customers</p>
            <p className="text-2xl font-bold text-gharbar-dark">{stats.customers}</p>
          </Link>
        </div>
      )}

      <div className="mt-12 p-6 bg-gharbar-light rounded-lg">
        <h2 className="font-semibold text-gharbar-dark mb-2">Quick links</h2>
        <p className="text-sm text-gray-600 mb-4">
          Manage products, orders, KYC verifications, and customer profiles from the sidebar.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/admin/products/new" className="px-4 py-2 bg-gharbar-primary text-white text-sm rounded-md hover:bg-gharbar-accent">
            Add product
          </Link>
          <Link href="/admin/kyc" className="px-4 py-2 border border-gharbar-primary text-gharbar-primary text-sm rounded-md hover:bg-gharbar-primary/5">
            Review KYC
          </Link>
          <Link href="/admin/orders" className="px-4 py-2 border border-gharbar-primary text-gharbar-primary text-sm rounded-md hover:bg-gharbar-primary/5">
            Manage orders
          </Link>
        </div>
      </div>
    </div>
  )
}
