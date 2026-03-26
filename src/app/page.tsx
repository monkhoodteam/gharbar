'use client'

import Link from 'next/link'
import ButtonLink from '@/components/ui/ButtonLink'

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="bg-white border-b border-gray-100 py-16 sm:py-20 md:py-28 lg:py-32">
        <div className="container-page text-center">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 tracking-tight">
            Rent what you need. Nothing more.
          </h1>
          <p className="mt-5 sm:mt-6 text-base text-gray-600 max-w-2xl mx-auto leading-relaxed px-1">
            Basics, Beyond the Bar. Furniture and appliances for students. No luxury, no fluff.
          </p>
          <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <ButtonLink href="/products" className="w-full sm:w-auto">
              Browse Products
            </ButtonLink>
            <ButtonLink href="/how-it-works" variant="secondary" className="w-full sm:w-auto">
              How It Works
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Why Gharbar */}
      <section className="section-spacing">
        <div className="container-page">
          <h2 className="text-2xl font-semibold text-gray-900 text-center mb-12 sm:mb-16">
            Why Gharbar
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 md:gap-10">
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-6 sm:p-8 text-center hover:shadow-card-hover hover:border-gray-200/80 hover:-translate-y-0.5 transition-all duration-300 ease-out">
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-4 sm:mb-5 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="text-xl sm:text-2xl font-bold text-primary">₹</span>
              </div>
              <h3 className="font-semibold text-gray-900 text-base sm:text-lg">Low monthly rates</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Pay per month. No deposits that break the bank.</p>
            </div>
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-6 sm:p-8 text-center hover:shadow-card-hover hover:border-gray-200/80 hover:-translate-y-0.5 transition-all duration-300 ease-out">
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-4 sm:mb-5 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="text-xl sm:text-2xl">✓</span>
              </div>
              <h3 className="font-semibold text-gray-900 text-base sm:text-lg">Only essentials</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Bed, table, fridge, fan. What you actually need.</p>
            </div>
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-6 sm:p-8 text-center hover:shadow-card-hover hover:border-gray-200/80 hover:-translate-y-0.5 transition-all duration-300 ease-out">
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-4 sm:mb-5 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="text-xl sm:text-2xl">→</span>
              </div>
              <h3 className="font-semibold text-gray-900 text-base sm:text-lg">Simple process</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Pick, rent, use. No hidden terms.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Product Categories */}
      <section className="section-spacing bg-gray-50">
        <div className="container-page">
          <h2 className="text-2xl font-semibold text-gray-900 text-center mb-10 sm:mb-14">
            Product Categories
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            <Link
              href="/products?category=furniture"
              className="block p-6 sm:p-8 bg-white rounded-xl shadow-card border border-gray-100/80 hover:shadow-card-hover hover:border-primary/20 hover:-translate-y-0.5 transition-all duration-300 ease-out"
            >
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Furniture</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Beds, tables, chairs, wardrobes. Room basics.</p>
              <span className="inline-block mt-4 sm:mt-5 text-primary font-medium transition-colors duration-200 hover:opacity-80">View items →</span>
            </Link>
            <Link
              href="/products?category=appliances"
              className="block p-6 sm:p-8 bg-white rounded-xl shadow-card border border-gray-100/80 hover:shadow-card-hover hover:border-primary/20 hover:-translate-y-0.5 transition-all duration-300 ease-out"
            >
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Appliances</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Fridge, washing machine, fan, induction. Daily use.</p>
              <span className="inline-block mt-4 sm:mt-5 text-primary font-medium transition-colors duration-200 hover:opacity-80">View items →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="section-spacing">
        <div className="container-page">
          <h2 className="text-2xl font-semibold text-gray-900 text-center mb-10 sm:mb-14">
            How It Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 md:gap-10">
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-5 sm:p-6 hover:shadow-card-hover hover:border-gray-200/80 transition-all duration-300 ease-out">
              <p className="text-3xl font-bold text-primary/30">1</p>
              <h3 className="mt-3 font-semibold text-gray-900 text-base sm:text-lg">Choose items</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Pick furniture and appliances you need.</p>
            </div>
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-5 sm:p-6 hover:shadow-card-hover hover:border-gray-200/80 transition-all duration-300 ease-out">
              <p className="text-3xl font-bold text-primary/30">2</p>
              <h3 className="mt-3 font-semibold text-gray-900 text-base sm:text-lg">Confirm and pay</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">Monthly rent. First month due at signup.</p>
            </div>
            <div className="bg-white rounded-xl shadow-card border border-gray-100/80 p-5 sm:p-6 hover:shadow-card-hover hover:border-gray-200/80 transition-all duration-300 ease-out">
              <p className="text-3xl font-bold text-primary/30">3</p>
              <h3 className="mt-3 font-semibold text-gray-900 text-base sm:text-lg">Delivery</h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600">We deliver. You use. Return when you leave.</p>
            </div>
          </div>
          <div className="mt-12 sm:mt-14 text-center">
            <Link href="/how-it-works" className="text-primary font-medium hover:opacity-80 transition-opacity duration-200 inline-block">
              Full details →
            </Link>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section className="py-16 sm:py-20 md:py-24 lg:py-28 bg-gray-900 text-white">
        <div className="max-w-3xl mx-auto container-page text-center">
          <h2 className="text-2xl font-semibold mb-5 sm:mb-6">Mission</h2>
          <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
            Student rooms need basics. A bed, a table, a place to put clothes. A fridge, a fan, a way to cook.
            Gharbar exists to provide those essentials at student-friendly rates. No luxury products. No decorative claims.
            Just what you need to make a room livable.
          </p>
        </div>
      </section>
    </>
  )
}
