import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="container-page py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 sm:gap-10">
          <div>
            <p className="font-semibold text-white text-lg">Gharbar</p>
            <p className="text-sm mt-1">Basics, Beyond the Bar</p>
          </div>
          <div>
            <p className="font-medium text-white text-sm mb-3">Pages</p>
            <div className="flex flex-col gap-2 text-sm">
              <Link href="/" className="hover:text-white transition-colors duration-200">Home</Link>
              <Link href="/products" className="hover:text-white transition-colors duration-200">Products</Link>
              <Link href="/how-it-works" className="hover:text-white transition-colors duration-200">How It Works</Link>
              <Link href="/why-gharbar" className="hover:text-white transition-colors duration-200">Why Gharbar</Link>
              <Link href="/contact" className="hover:text-white transition-colors duration-200">Contact</Link>
              <Link href="/cart" className="hover:text-white transition-colors duration-200">Cart</Link>
              <Link href="/portal/orders" className="hover:text-white transition-colors duration-200">My Orders</Link>
            </div>
          </div>
          <div>
            <p className="font-medium text-white text-sm mb-3">Support</p>
            <p className="text-sm">Students first. Minimal hassles.</p>
          </div>
          <div>
            <p className="font-medium text-white text-sm mb-3">Contact</p>
            <p className="text-sm">hello@gharbar.in</p>
          </div>
        </div>
        <div className="border-t border-gray-700 mt-8 pt-8 text-center text-sm text-gray-400">
          © {new Date().getFullYear()} Gharbar. For students.
        </div>
      </div>
    </footer>
  )
}
