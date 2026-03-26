import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'

const DC_ACCOUNTS: Record<string, string> = {
  com: 'https://accounts.zoho.com',
  in: 'https://accounts.zoho.in',
  eu: 'https://accounts.zoho.eu',
  'com.au': 'https://accounts.zoho.com.au',
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.redirect(new URL('/admin?error=unauthorized', request.url))
  }

  const code = request.nextUrl.searchParams.get('code')
  const location = request.nextUrl.searchParams.get('state') || request.nextUrl.searchParams.get('location') || 'com'

  if (!code) {
    return NextResponse.redirect(new URL('/admin/zoho?error=no_code', request.url))
  }

  const clientId = process.env.ZOHO_CLIENT_ID
  const clientSecret = process.env.ZOHO_CLIENT_SECRET
  const redirectUri = process.env.ZOHO_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/admin/zoho/callback`

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/admin/zoho?error=config', request.url))
  }

  const base = DC_ACCOUNTS[location] || DC_ACCOUNTS.com
  const tokenUrl = `${base}/oauth/v2/token`
  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  })

  const tokenRes = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  })

  const tokenData = await tokenRes.json()
  if (!tokenRes.ok || tokenData.error) {
    return NextResponse.redirect(new URL(`/admin/zoho?error=${encodeURIComponent(tokenData.error || 'token_failed')}`, request.url))
  }

  const DC_APIS: Record<string, string> = {
    com: 'https://www.zohoapis.com',
    in: 'https://www.zohoapis.in',
    eu: 'https://www.zohoapis.eu',
    'com.au': 'https://www.zohoapis.com.au',
  }
  const apiBase = DC_APIS[location] || DC_APIS.com
  const authHeader = `Zoho-oauthtoken ${tokenData.access_token}`

  // Try Zoho Books organizations first
  let orgId: string | undefined
  const booksRes = await fetch(`${apiBase}/books/v3/organizations`, {
    headers: { Authorization: authHeader },
  })
  const booksData = await booksRes.json()
  orgId = booksData?.organizations?.[0]?.organization_id

  // Fallback: try Zoho Inventory organizations (e.g. if user has Inventory but not Books)
  if (!orgId) {
    const invRes = await fetch(`${apiBase}/inventory/v1/organizations`, {
      headers: { Authorization: authHeader },
    })
    const invData = await invRes.json()
    orgId = invData?.organizations?.[0]?.organization_id
  }

  if (!orgId) {
    return NextResponse.redirect(new URL('/admin/zoho?error=no_org', request.url))
  }

  if (!supabaseAdmin) {
    return NextResponse.redirect(new URL('/admin/zoho?error=db', request.url))
  }

  await supabaseAdmin.from('zoho_settings').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  const { error } = await supabaseAdmin.from('zoho_settings').insert({
    refresh_token: tokenData.refresh_token,
    organization_id: orgId,
    datacenter: location,
  })

  if (error) {
    return NextResponse.redirect(new URL(`/admin/zoho?error=${encodeURIComponent(error.message)}`, request.url))
  }

  return NextResponse.redirect(new URL('/admin/zoho?connected=1', request.url))
}
