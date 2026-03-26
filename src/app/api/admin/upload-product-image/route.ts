import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'

const PRODUCT_IMAGES_BUCKET = 'product-images'

/** Upload a product image and return a signed URL */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'Storage not configured' }, { status: 500 })

    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file || !file.size) return NextResponse.json({ error: 'No file' }, { status: 400 })

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    if (!['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
      return NextResponse.json({ error: 'Invalid format. Use JPG, PNG, GIF, or WebP' }, { status: 400 })
    }
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Max 5 MB' }, { status: 400 })

    const path = `uploads/${crypto.randomUUID()}.${ext}`
    const buffer = await file.arrayBuffer()

    const { error: uploadError } = await supabaseAdmin.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(path, buffer, { upsert: false, contentType: file.type })

    if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 })

    const { data: signed } = await supabaseAdmin.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .createSignedUrl(path, 31536000)
    const url = signed?.signedUrl
    if (!url) {
      const { data: pub } = supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path)
      return NextResponse.json({ url: pub.publicUrl })
    }
    return NextResponse.json({ url })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Upload failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
