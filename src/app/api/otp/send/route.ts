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

async function sendSms(phone: string, otp: string): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN

  if (!sid || !token) {
    console.log(`[DEMO] Phone OTP for ${phone}: use 123456`)
    return { ok: true }
  }

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        },
        body: new URLSearchParams({
          To: phone,
          From: process.env.TWILIO_PHONE_NUMBER || '',
          Body: `Your Gharbar verification code is: ${otp}. Valid for 10 minutes.`,
        }),
      }
    )
    const data = await res.json()
    if (data.error_code) return { ok: false, error: data.message }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export async function POST(request: Request) {
  try {
    const { phone } = await request.json()
    if (!phone || typeof phone !== 'string') {
      return NextResponse.json({ error: 'Phone number required' }, { status: 400 })
    }

    const normalized = normalizePhone(phone)
    if (normalized.length < 12) {
      return NextResponse.json({ error: 'Invalid phone number' }, { status: 400 })
    }

    const useDemoOtp = !process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN
    const otp = useDemoOtp ? '123456' : String(Math.floor(100000 + Math.random() * 900000))
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    await supabase.from('phone_otps').delete().eq('phone', normalized).lt('expires_at', new Date().toISOString())

    const { error: insertErr } = await supabase.from('phone_otps').insert({
      phone: normalized,
      otp_hash: hashOtp(otp),
      expires_at: expiresAt.toISOString(),
    })

    if (insertErr) {
      return NextResponse.json({ error: 'Failed to create OTP' }, { status: 500 })
    }

    const sms = await sendSms(normalized, otp)
    if (!sms.ok) {
      return NextResponse.json({ error: sms.error || 'Failed to send SMS' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
