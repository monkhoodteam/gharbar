'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface Product {
  id: string
  name: string
  description: string | null
  price: number
  category: string
  color: string | null
  image_url: string | null
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/admin/products')
        const data = await res.json()
        if (!res.ok) {
          const msg = (data?.error as string) || `Failed to load (${res.status})`
          throw new Error(msg)
        }
        setProducts(Array.isArray(data) ? data : [])
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleResetAndSync = async () => {
    if (!confirm('Delete all products and sync fresh from Zoho Inventory? This cannot be undone.')) return
    setResetting(true)
    try {
      const res = await fetch('/api/admin/zoho/reset-and-sync-from-inventory', { method: 'POST' })
      const text = await res.text()
      const data = text ? (() => { try { return JSON.parse(text) } catch { return {} } })() : {}
      if (res.ok) {
        const itemsFetched = data.itemsFetched ?? '?'
        alert(`${data.message || 'Done'}\n\nZoho items: ${itemsFetched}\nProducts created: ${data.created ?? 0}\nImages: ${data.imagesSynced ?? 0}`)
        const listRes = await fetch('/api/admin/products?t=' + Date.now())
        const listData = await listRes.json()
        if (listRes.ok) setProducts(Array.isArray(listData) ? listData : listData?.data ?? [])
      } else {
        alert(data?.error || `Failed (${res.status})`)
      }
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setResetting(false)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm('Delete "' + name + '"?')) return
    try {
      const res = await fetch('/api/admin/products/' + id, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete')
      setProducts((p) => p.filter((x) => x.id !== id))
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gharbar-dark">Products</h1>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleResetAndSync}
            disabled={resetting}
            className="px-4 py-2 bg-gharbar-primary text-white text-sm font-medium rounded-md hover:bg-gharbar-accent disabled:opacity-50"
          >
            {resetting ? 'Resetting & Syncing…' : 'Reset & Sync from Zoho'}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : products.length === 0 ? (
        <p className="text-gray-500">No products. Click &quot;Reset & Sync from Zoho&quot; to pull products from Zoho Inventory.</p>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Color</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center shrink-0 overflow-hidden">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="w-12 h-12 object-cover" />
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gharbar-dark">{p.name}</p>
                        <p className="text-sm text-gray-500 truncate max-w-xs">{p.description || '-'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 capitalize">{p.category}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{p.color || '-'}</td>
                  <td className="px-4 py-3 text-sm font-medium">₹{p.price}/mo</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={'/admin/products/' + p.id + '/edit'} className="text-gharbar-primary hover:underline text-sm mr-3">
                      Edit
                    </Link>
                    <button onClick={() => handleDelete(p.id, p.name)} className="text-red-600 hover:underline text-sm">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
