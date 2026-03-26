'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    function isAbortError(err: unknown): boolean {
      if (!err || typeof err !== 'object') return false
      const e = err as { name?: string; message?: string }
      return e.name === 'AbortError' || (typeof e.message === 'string' && e.message.toLowerCase().includes('abort'))
    }

    // Prevent Supabase auth AbortError from showing as unhandled runtime error (e.g. on hot reload or fast nav)
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isAbortError(event.reason)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('unhandledrejection', onUnhandledRejection)

    Promise.resolve()
      .then(() => supabase.auth.getSession())
      .then(({ data: { session } }) => {
        if (cancelled) return
        setSession(session)
        setUser(session?.user ?? null)
      })
      .catch((err) => {
        if (isAbortError(err)) return
        console.error('Auth getSession:', err)
        if (!cancelled) {
          setSession(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    let subscription: { unsubscribe: () => void } | null = null
    try {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (cancelled) return
        setSession(session)
        setUser(session?.user ?? null)
      })
      subscription = data.subscription
    } catch (err) {
      if (!isAbortError(err)) console.error('Auth onAuthStateChange:', err)
    }

    return () => {
      cancelled = true
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
      try {
        subscription?.unsubscribe()
      } catch (err) {
        if (!isAbortError(err)) console.error('Auth unsubscribe:', err)
      }
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error as Error | null }
  }

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password })
    return { error: error as Error | null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
