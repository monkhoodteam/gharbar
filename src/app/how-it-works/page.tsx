export default function HowItWorksPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-2xl md:text-3xl font-bold text-gharbar-dark mb-2">How It Works</h1>
      <p className="text-gray-600 mb-12">Simple steps. No complexity.</p>

      <div className="space-y-12">
        <div>
          <p className="text-2xl font-bold text-gharbar-primary mb-4">1. Browse and choose</p>
          <p className="text-gray-600">
            Go to Products. Pick the furniture and appliances you need. Bed, table, fridge, fan—whatever fits your room and budget.
          </p>
        </div>

        <div>
          <p className="text-2xl font-bold text-gharbar-primary mb-4">2. Sign up and pay</p>
          <p className="text-gray-600">
            Create an account with your college ID. Pay the first month’s rent. No big deposits. Monthly billing after that.
          </p>
        </div>

        <div>
          <p className="text-2xl font-bold text-gharbar-primary mb-4">3. Delivery</p>
          <p className="text-gray-600">
            We deliver to your address. Setup is included. You use the items. Keep them as long as you need.
          </p>
        </div>

        <div>
          <p className="text-2xl font-bold text-gharbar-primary mb-4">4. Return</p>
          <p className="text-gray-600">
            When you leave or no longer need items, we pick them up. No hassle. No extra charges for normal wear.
          </p>
        </div>
      </div>

      <div className="mt-16 p-6 bg-gharbar-light rounded-lg">
        <p className="font-medium text-gharbar-dark">Need help?</p>
        <p className="mt-2 text-gray-600 text-sm">
          Reach out via Contact. We respond within 24 hours.
        </p>
      </div>
    </div>
  )
}
