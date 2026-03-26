'use client'

import Link from 'next/link'
import { useCart } from '@/context/CartContext'

interface ProductCardProps {
  id: string
  name: string
  description: string
  price: number
  category?: string
  color?: string | null
  imageUrl?: string | null
  href?: string
}

export default function ProductCard({
  id,
  name,
  description,
  price,
  category,
  color,
  imageUrl,
  href,
}: ProductCardProps) {
  const { addToCart, getQuantity, updateQuantity, removeFromCart } = useCart()
  const quantity = getQuantity(id)

  const imageContent = imageUrl ? (
    <img src={imageUrl} alt={name} className="w-full h-full object-cover" />
  ) : (
    <span className="flex w-full h-full items-center justify-center text-5xl text-gray-300">
      {category === 'furniture' ? '🪑' : '📦'}
    </span>
  )

  const imageWrapper = href ? (
    <Link href={href} className="relative block w-full aspect-[4/3] bg-gray-100 overflow-hidden rounded-t-xl">
      <span className="block w-full h-full transition-transform duration-300 ease-out group-hover:scale-105">
        {imageContent}
      </span>
    </Link>
  ) : (
    <div className="relative block w-full aspect-[4/3] bg-gray-100 overflow-hidden rounded-t-xl">
      {imageContent}
    </div>
  )

  return (
    <div className="group bg-white rounded-xl shadow-card overflow-hidden border border-gray-100/80 hover:shadow-card-hover hover:border-gray-200/80 hover:-translate-y-0.5 transition-all duration-300 ease-out">
      {imageWrapper}
      <div className="p-5 flex flex-col min-h-[140px]">
        <div className="flex-1">
          {href ? (
            <Link
              href={href}
              className="font-semibold text-gray-900 hover:text-primary transition-colors duration-200 line-clamp-2"
            >
              {name}
            </Link>
          ) : (
            <h3 className="font-semibold text-gray-900 line-clamp-2">{name}</h3>
          )}
          <p className="text-sm text-gray-600 mt-1 line-clamp-2">{description}</p>
          {color && (
            <p className="text-xs text-gray-500 mt-1">Color: {color}</p>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xl font-bold text-primary">
            ₹{price}
            <span className="text-sm font-normal text-gray-500">/month</span>
          </p>
          {quantity === 0 ? (
            <button
              onClick={() => addToCart(id, name, price)}
              className="px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-hover active:scale-[0.98] transition-all duration-200 ease-out"
            >
              Book Now
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateQuantity(id, quantity - 1)}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-all duration-200"
                aria-label="Decrease"
              >
                −
              </button>
              <span className="min-w-[1.5rem] text-center font-medium text-gray-900">
                {quantity}
              </span>
              <button
                onClick={() => updateQuantity(id, quantity + 1)}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-all duration-200"
                aria-label="Increase"
              >
                +
              </button>
              <button
                onClick={() => removeFromCart(id)}
                className="text-xs text-gray-500 hover:text-red-600 ml-1 transition-colors duration-200"
                title="Remove"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
