'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'

export default function ContactPage() {
  const [sent, setSent] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <div className="container-page py-14 max-w-xl mx-auto">
      <h1 className="text-4xl font-bold text-gray-900 mb-2">Contact</h1>
      <p className="text-base text-gray-600 mb-8">
        Questions about renting? Reach out. We reply within 24 hours.
      </p>

      {sent ? (
        <Card>
          <p className="font-semibold text-gray-900">Message sent.</p>
          <p className="mt-2 text-base text-gray-600">We will get back to you soon.</p>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="label-base">Name</label>
              <input
                id="name"
                type="text"
                required
                className="input-base"
                placeholder="Your name"
              />
            </div>
            <div>
              <label htmlFor="email" className="label-base">Email</label>
              <input
                id="email"
                type="email"
                required
                className="input-base"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="message" className="label-base">Message</label>
              <textarea
                id="message"
                rows={4}
                required
                className="input-base resize-y"
                placeholder="Your question or request"
              />
            </div>
            <Button type="submit">Send</Button>
          </form>
        </Card>
      )}

      <div className="mt-12 pt-8 border-t border-gray-200">
        <p className="text-sm text-gray-600">Email: hello@gharbar.in</p>
        <p className="text-sm text-gray-600 mt-1">For students. For basics.</p>
      </div>
    </div>
  )
}
