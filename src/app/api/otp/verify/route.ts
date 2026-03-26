import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return '+91' + digits
  if (digits.length === 12 && digits.startsWith('91')) return '+' + digits
  return '+91' + digits
}

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex')
}

export async function POST(request: Request) {
  try {
    const { phone, otp } = await request.json()
    if (!phone || !otp || typeof phone !== 'string' || typeof otp !== 'string') {
      return NextResponse.json({ error: 'Phone and OTP required' }, { status: 400 })
    }

    const normalized = normalizePhone(phone)
    const otpHash = hashOtp(otp)

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const { data: rows, error } = await supabase
      .from('phone_otps')
      .select('id')
      .eq('phone', normalized)
      .eq('otp_hash', otpHash)
      .gte('expires_at', new Date().toISOString())
      .limit(1)

    if (error || !rows?.length) {
      return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 400 })
    }

    await supabase.from('phone_otps').delete().eq('id', rows[0].id)

    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
