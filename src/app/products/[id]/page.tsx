'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCart } from '@/context/CartContext'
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

export default function ProductDetailPage() {
  const params = useParams()
  const id = params.id as string
  const { addToCart, getQuantity, updateQuantity, removeFromCart } = useCart()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const quantity = product ? getQuantity(product.id) : 0

  useEffect(() => {
    if (!id) return

    async function fetchProduct() {
      setLoading(true)
      setError(null)

      try {
        const { data, error: fetchError } = await supabase
          .from('products')
          .select('*')
          .eq('id', id)
          .single()

        if (fetchError) throw fetchError
        setProduct(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Product not found')
        setProduct(null)
      } finally {
        setLoading(false)
      }
    }

    fetchProduct()
  }, [id])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-full mb-2" />
          <div className="h-4 bg-gray-200 rounded w-2/3" />
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gharbar-dark mb-2">Product not found</h1>
        <p className="text-gray-600 mb-8">{error || 'This product does not exist.'}</p>
        <Link
          href="/products"
          className="inline-flex px-6 py-3 bg-gharbar-primary text-white font-medium rounded-md hover:bg-gharbar-accent transition"
        >
          Browse Products
        </Link>
      </div>
    )
  }

  const categoryLabel = product.category === 'furniture' ? 'Furniture' : 'Appliances'

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <Link
        href="/products"
        className="text-sm text-gharbar-primary hover:underline mb-6 inline-block"
      >
        ← Back to products
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Product image or placeholder */}
        <div className="aspect-square bg-gharbar-light rounded-lg flex items-center justify-center overflow-hidden">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="object-cover w-full h-full"
            />
          ) : (
            <span className="text-6xl text-gray-300">
              {product.category === 'furniture' ? '🪑' : '📦'}
            </span>
          )}
        </div>

        {/* Product info */}
        <div>
          <p className="text-sm text-gray-500 mb-1">{categoryLabel}</p>
          <h1 className="text-2xl md:text-3xl font-bold text-gharbar-dark mb-4">
            {product.name}
          </h1>
          <p className="text-gray-600 mb-6">
            {product.description || 'No description available.'}
          </p>
          {product.color && (
            <p className="text-sm text-gray-600 mb-6">Color: {product.color}</p>
          )}

          <div className="p-6 bg-gharbar-light rounded-lg mb-6">
            <p className="text-sm text-gray-600 mb-1">Monthly rent</p>
            <p className="text-3xl font-bold text-gharbar-primary">
              ₹{product.price}
              <span className="text-lg font-normal text-gray-500">/month</span>
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Security deposit: ₹{product.price * 2} (refundable)
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            {quantity === 0 ? (
              <button
                onClick={() => addToCart(product.id, product.name, product.price)}
                className="px-8 py-3 bg-gharbar-primary text-white font-medium rounded-md hover:bg-gharbar-accent transition"
              >
                Add to Rent
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 border border-gray-200 rounded-md">
                  <button
                    onClick={() => updateQuantity(product.id, quantity - 1)}
                    className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-l-md"
                    aria-label="Decrease"
                  >
                    −
                  </button>
                  <span className="min-w-[2rem] text-center font-medium">{quantity}</span>
                  <button
                    onClick={() => updateQuantity(product.id, quantity + 1)}
                    className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-r-md"
                    aria-label="Increase"
                  >
                    +
                  </button>
                </div>
                <button
                  onClick={() => removeFromCart(product.id)}
                  className="text-sm text-gray-500 hover:text-red-600"
                >
                  Remove from cart
                </button>
              </div>
            )}
            <Link
              href="/cart"
              className="px-8 py-3 border border-gharbar-dark text-gharbar-dark font-medium rounded-md hover:bg-gharbar-dark hover:text-white transition text-center"
            >
              View Cart
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
