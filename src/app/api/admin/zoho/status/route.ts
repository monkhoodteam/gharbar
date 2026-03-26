import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('organization_id, datacenter, created_at').limit(1).single()

  const dc = settings?.datacenter || process.env.ZOHO_DATACENTER || 'com'
  const redirectUri = process.env.ZOHO_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/admin/zoho/callback`
  const crm_enabled = process.env.ZOHO_CRM_ENABLED !== 'false'

  return NextResponse.json({
    connected: !!settings,
    organization_id: settings?.organization_id,
    datacenter: dc,
    connected_at: settings?.created_at,
    redirect_uri: redirectUri,
    crm_enabled,
  })
}
