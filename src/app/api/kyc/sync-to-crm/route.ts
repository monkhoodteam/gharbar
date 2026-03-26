/**
 * Sync the logged-in user's KYC/profile data to their Zoho CRM Contact.
 * Call this after the customer submits KYC so the same Contact in CRM shows the latest data.
 * No body required; uses session user_id.
 */
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { updateCrmContactFromUser } from '@/lib/zohoSyncOrder'

export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (process.env.ZOHO_CRM_ENABLED === 'false') {
    return NextResponse.json({ ok: true, message: 'CRM sync disabled' })
  }

  try {
    const result = await updateCrmContactFromUser(user.id)
    if (result.ok) return NextResponse.json({ ok: true, message: 'CRM Contact updated' })
    return NextResponse.json({ ok: false, error: result.reason }, { status: 400 })
  } catch (e) {
    console.error('KYC sync to CRM failed:', e)
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Sync failed' },
      { status: 500 }
    )
  }
}
