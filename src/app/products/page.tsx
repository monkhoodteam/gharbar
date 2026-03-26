'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, useEffect, useCallback, Suspense } from 'react'
import ProductCard from '@/components/ProductCard'
import { supabase } from '@/lib/supabase'

interface Product {
  id: string
  name: string
  description: string | null
  price: number
  category: string
  color: string | null
  image_url: string | null
}

function ProductsContent() {
  const searchParams = useSearchParams()
  const category = searchParams.get('category')

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      let query = supabase.from('products').select('*')
      if (category === 'furniture' || category === 'appliances') {
        query = query.eq('category', category)
      }
      const { data, error: fetchError } = await query.order('price', { ascending: true })
      if (fetchError) throw fetchError
      setProducts(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [category])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  if (loading) {
    return (
      <div className="container-page py-16">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Products</h1>
        <p className="text-base text-gray-600 mb-10">Loading...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container-page py-16">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Products</h1>
        <p className="text-red-600 mb-2">{error}</p>
        <p className="text-sm text-gray-600 mb-6">
          Check that <strong>.env.local</strong> has <code className="bg-gray-100 px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="bg-gray-100 px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then restart the dev server.
        </p>
        <button
          type="button"
          onClick={() => fetchProducts()}
          className="px-6 py-3 bg-primary text-white font-medium rounded-lg hover:bg-primary-hover transition-colors"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="container-page py-12 sm:py-14 lg:py-16">
      <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">Products</h1>
      <p className="text-base text-gray-600 mb-8 sm:mb-10">Furniture and appliances. Rent what you need.</p>

      <div className="flex flex-wrap gap-2 sm:gap-3 mb-8 sm:mb-10">
        <Link
          href="/products"
          className={`px-4 sm:px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
            !category
              ? 'bg-primary text-white hover:bg-primary-hover'
              : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400/50'
          }`}
        >
          All
        </Link>
        <Link
          href="/products?category=furniture"
          className={`px-4 sm:px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
            category === 'furniture'
              ? 'bg-primary text-white hover:bg-primary-hover'
              : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400/50'
          }`}
        >
          Furniture
        </Link>
        <Link
          href="/products?category=appliances"
          className={`px-4 sm:px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
            category === 'appliances'
              ? 'bg-primary text-white hover:bg-primary-hover'
              : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400/50'
          }`}
        >
          Appliances
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            id={product.id}
            name={product.name}
            description={product.description || ''}
            price={product.price}
            category={product.category}
            imageUrl={product.image_url}
            color={product.color}
            href={`/products/${product.id}`}
          />
        ))}
      </div>

      {products.length === 0 && (
        <p className="text-gray-500 text-center py-12">No products found.</p>
      )}
    </div>
  )
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="container-page py-16">Loading...</div>}>
      <ProductsContent />
    </Suspense>
  )
}
