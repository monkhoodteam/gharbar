import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { isAdminEmail } from '@/lib/supabaseAdmin'
import { getZohoAuthUrl } from '@/lib/zohoBooks'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dc = process.env.ZOHO_DATACENTER || 'com'
    const url = getZohoAuthUrl(dc)
    return NextResponse.redirect(url)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Zoho auth failed'
    const baseUrl = request.nextUrl.origin
    return NextResponse.redirect(new URL(`/admin/zoho?error=${encodeURIComponent(msg)}`, baseUrl))
  }
}
