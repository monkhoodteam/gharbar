'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

export default function EditProductPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState('furniture')
  const [color, setColor] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/admin/products/${id}`)
        if (!res.ok) throw new Error('Not found')
        const data = await res.json()
        setName(data.name)
        setDescription(data.description || '')
        setPrice(String(data.price))
        setCategory(data.category || 'furniture')
        setColor(data.color || '')
        setImageUrl(data.image_url || '')
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          price: Number(price),
          category,
          color: color || null,
          image_url: imageUrl || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update')
      router.push('/admin/products')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="p-8">Loading...</div>

  return (
    <div className="p-8">
      <Link href="/admin/products" className="text-sm text-gharbar-primary hover:underline mb-6 inline-block">
        ← Back to products
      </Link>
      <h1 className="text-2xl font-bold text-gharbar-dark mb-8">Edit product</h1>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-2 border rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full px-4 py-2 border rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Price (₹/month)</label>
          <input type="number" required min={0} value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-4 py-2 border rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-4 py-2 border rounded-md">
            <option value="furniture">Furniture</option>
            <option value="appliances">Appliances</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
          <input type="text" value={color} onChange={(e) => setColor(e.target.value)} placeholder="e.g. Brown, White" className="w-full px-4 py-2 border rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Product image</label>
          <div className="flex gap-3 items-start">
            <div className="flex-1 space-y-2">
              <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste image URL or upload below" className="w-full px-4 py-2 border rounded-md" />
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  id="product-image-upload"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    setUploading(true)
                    setError('')
                    try {
                      const fd = new FormData()
                      fd.append('file', file)
                      const res = await fetch('/api/admin/upload-product-image', { method: 'POST', body: fd })
                      const data = await res.json()
                      if (res.ok) {
                        setImageUrl(data.url)
                      } else {
                        setError(data.error || 'Upload failed')
                      }
                    } catch {
                      setError('Upload failed')
                    } finally {
                      setUploading(false)
                      e.target.value = ''
                    }
                  }}
                />
                <label htmlFor="product-image-upload" className="px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 text-sm">
                  {uploading ? 'Uploading…' : 'Upload image'}
                </label>
              </div>
            </div>
            {imageUrl && (
              <div className="w-20 h-20 rounded overflow-hidden border border-gray-200 shrink-0">
                <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" onError={() => setImageUrl('')} />
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-4">
          <button type="submit" disabled={saving} className="px-6 py-2 bg-gharbar-primary text-white rounded-md hover:bg-gharbar-accent disabled:opacity-50">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
          <Link href="/admin/products" className="px-6 py-2 border rounded-md hover:bg-gray-50">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
