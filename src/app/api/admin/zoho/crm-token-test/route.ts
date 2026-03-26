/**
 * One-time debug: test CRM refresh token. GET returns Zoho's raw token response (success or error).
 * Use to see exact error when Sync to CRM says "invalid_code". Remove or restrict in production.
 */

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { isAdminEmail } from '@/lib/supabaseAdmin'
const DC_ACCOUNTS: Record<string, string> = {
  com: 'https://accounts.zoho.com',
  in: 'https://accounts.zoho.in',
  eu: 'https://accounts.zoho.eu',
  'com.au': 'https://accounts.zoho.com.au',
}

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const clientId = process.env.ZOHO_CRM_CLIENT_ID?.trim()
    const clientSecret = process.env.ZOHO_CRM_CLIENT_SECRET?.trim()
    const refreshToken = process.env.ZOHO_CRM_REFRESH_TOKEN?.trim()
    const dc = process.env.ZOHO_CRM_DATACENTER || process.env.ZOHO_DATACENTER || 'in'
    const base = DC_ACCOUNTS[dc] || DC_ACCOUNTS.in

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json({
        error: 'Missing ZOHO_CRM_* env vars',
        hasClientId: !!clientId,
        hasClientSecret: !!clientSecret,
        hasRefreshToken: !!refreshToken,
        datacenter: dc,
        tokenUrl: `${base}/oauth/v2/token`,
      }, { status: 400 })
    }

    const params = new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    })
    const res = await fetch(`${base}/oauth/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
    const data = await res.json().catch(() => ({}))
    const success = res.ok && !data.error
    return NextResponse.json({
      ok: success,
      status: res.status,
      zohoResponse: data,
      tokenUrlUsed: `${base}/oauth/v2/token`,
      datacenter: dc,
      hint: data.error === 'invalid_code'
        ? 'Zoho rejected the token. The value in ZOHO_CRM_REFRESH_TOKEN may be the one-time code instead of the refresh_token from the exchange response. Run the exchange again and copy only the "refresh_token" value.'
        : undefined,
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
