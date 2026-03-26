import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'

/** Returns config status (no secrets) to help debug connection issues */
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const redirectUri = process.env.ZOHO_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/admin/zoho/callback`

    const checks = {
      ZOHO_CLIENT_ID: !!process.env.ZOHO_CLIENT_ID,
      ZOHO_CLIENT_SECRET: !!process.env.ZOHO_CLIENT_SECRET,
      ZOHO_REDIRECT_URI: !!process.env.ZOHO_REDIRECT_URI,
      ZOHO_DATACENTER: process.env.ZOHO_DATACENTER || 'com',
      redirect_uri_used: redirectUri,
      supabase_admin: !!supabaseAdmin,
    }

    const missing = Object.entries(checks)
      .filter(([k, v]) => k.startsWith('ZOHO_') && typeof v === 'boolean' && !v)
      .map(([k]) => k)

    return NextResponse.json({
      ...checks,
      ready: checks.ZOHO_CLIENT_ID && checks.ZOHO_CLIENT_SECRET && checks.supabase_admin,
      missing: missing.length ? missing : undefined,
      tips: [],
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
