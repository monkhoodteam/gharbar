/**
 * One-time helper: exchange a Zoho Self Client "Generate Code" for access + refresh tokens.
 * POST { "code": "1000.xxx..." } → returns Zoho response; copy "refresh_token" into ZOHO_CRM_REFRESH_TOKEN.
 * Self Client may not require redirect_uri; we try with and without.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { isAdminEmail } from '@/lib/supabaseAdmin'

const TOKEN_URL = 'https://accounts.zoho.in/oauth/v2/token'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: { code?: string }
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Send JSON body with "code": "your_generated_code"' }, { status: 400 })
    }
    const code = body?.code?.trim()
    if (!code) {
      return NextResponse.json({ error: 'Missing "code" in body. Generate a code in Zoho Self Client, then POST it here.' }, { status: 400 })
    }

    const clientId = process.env.ZOHO_CRM_CLIENT_ID
    const clientSecret = process.env.ZOHO_CRM_CLIENT_SECRET
    // Self Client does not require redirect_uri for token exchange; including it can cause invalid_code
    const redirectUri = process.env.ZOHO_CRM_REDIRECT_URI

    if (!clientId || !clientSecret) {
      return NextResponse.json({ error: 'ZOHO_CRM_CLIENT_ID and ZOHO_CRM_CLIENT_SECRET must be set in .env.local' }, { status: 500 })
    }

    const params = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'authorization_code',
    })
    if (redirectUri) params.set('redirect_uri', redirectUri)

    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.error) {
      return NextResponse.json(
        { error: data?.error || data?.message || 'Token exchange failed', details: data },
        { status: 400 }
      )
    }
    if (!data.refresh_token) {
      return NextResponse.json(
        { error: 'Zoho did not return a refresh_token. Response: ' + JSON.stringify(data) },
        { status: 400 }
      )
    }

    return NextResponse.json({
      message: 'Copy the refresh_token below into .env.local as ZOHO_CRM_REFRESH_TOKEN, then restart the server. It must be different from the code you pasted.',
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Exchange failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
