'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const { signUp } = useAuth()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error: err } = await signUp(email, password)
    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    setSuccess(true)
    setTimeout(() => {
      router.push('/cart')
      router.refresh()
    }, 1500)
  }

  if (success) {
    return (
      <div className="container-page py-20 text-center max-w-md mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Check your email</h1>
        <p className="text-base text-gray-600 mb-4">
          We sent a confirmation link to {email}. Click it to verify your account.
        </p>
        <p className="text-sm text-gray-500">Redirecting to cart...</p>
      </div>
    )
  }

  return (
    <div className="container-page py-16 max-w-md mx-auto">
      <h1 className="text-4xl font-bold text-gray-900 mb-2">Sign up</h1>
      <p className="text-base text-gray-600 mb-8">Create an account to rent products.</p>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="label-base">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-base"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="label-base">Password</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-base"
              placeholder="Min 6 characters"
            />
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating account...' : 'Sign up'}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-base text-gray-600">
        Already have an account?{' '}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Login
        </Link>
      </p>
    </div>
  )
}
