export default function WhyGharbarPage() {
  const points = [
    {
      title: 'Student-first pricing',
      desc: 'Monthly rents kept low. No hidden charges. We know your budget is tight.',
    },
    {
      title: 'Only essentials',
      desc: 'No luxury items. Beds, tables, fridges, fans. What you need to live, not to impress.',
    },
    {
      title: 'Simple terms',
      desc: 'Clear rental periods. Easy return process. No confusing clauses.',
    },
    {
      title: 'Honest approach',
      desc: 'We say what we offer. No decorative claims. Just basics done right.',
    },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-2xl md:text-3xl font-bold text-gharbar-dark mb-2">Why Gharbar</h1>
      <p className="text-gray-600 mb-12">
        Basics, Beyond the Bar. We exist because student rooms need essentials, not extras.
      </p>

      <div className="space-y-8">
        {points.map((item, i) => (
          <div key={i} className="border-b border-gray-100 pb-8 last:border-0">
            <h2 className="text-lg font-semibold text-gharbar-dark">{item.title}</h2>
            <p className="mt-2 text-gray-600">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-16 p-6 bg-gharbar-dark text-white rounded-lg">
        <p className="font-medium">Our promise</p>
        <p className="mt-2 text-gray-300 text-sm">
          We will not sell you luxury. We will not add fluff. We will give you functional items at fair prices.
        </p>
      </div>
    </div>
  )
}
