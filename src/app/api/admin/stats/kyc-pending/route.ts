import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ count: 0 })
  const { count } = await supabaseAdmin.from('orders').select('*', { count: 'exact', head: true }).eq('kyc_status', 'SUBMITTED')
  return NextResponse.json({ count: count ?? 0 })
}
