import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { getInventoryItem, getInventoryItemImage } from '@/lib/zohoInventory'
import type { ZohoSettings } from '@/lib/zohoBooks'

const PRODUCT_IMAGES_BUCKET = 'product-images'

async function uploadProductImage(
  itemId: string,
  buffer: ArrayBuffer,
  ext: string
): Promise<string | null> {
  if (!supabaseAdmin) return null
  const path = `zoho/${itemId}.${ext}`
  const { error } = await supabaseAdmin.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, buffer, { upsert: true, contentType: `image/${ext}` })
  if (error) return null
  const { data: signed } = await supabaseAdmin.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .createSignedUrl(path, 31536000)
  if (signed?.signedUrl) return signed.signedUrl
  const { data: pub } = supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path)
  return pub.publicUrl
}

/** Sync images only - updates image_url for products that have Zoho Inventory mappings.
 *  Add ?debug=1 to get per-item diagnostics (noDocuments, noImage, uploadFailed, ok). */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

    const { searchParams } = new URL(request.url)
    const debug = searchParams.get('debug') === '1'

    const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
    if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })

    const { data: mappings } = await supabaseAdmin
      .from('zoho_inventory_product_mapping')
      .select('product_id, zoho_inventory_item_id')

    const details: Array<{ product_id: string; zoho_item_id: string; reason: string }> = []
    let updated = 0

    for (const m of mappings || []) {
      try {
        if (debug) {
          const item = await getInventoryItem(settings as ZohoSettings, m.zoho_inventory_item_id)
          const hasDocs = item?.documents && item.documents.length > 0
          if (!hasDocs) {
            details.push({ product_id: m.product_id, zoho_item_id: m.zoho_inventory_item_id, reason: 'noDocuments' })
            continue
          }
        }

        const img = await getInventoryItemImage(settings as ZohoSettings, m.zoho_inventory_item_id)
        if (!img) {
          if (debug) details.push({ product_id: m.product_id, zoho_item_id: m.zoho_inventory_item_id, reason: 'noImage' })
          continue
        }

        const imageUrl = await uploadProductImage(m.zoho_inventory_item_id, img.buffer, img.ext)
        if (!imageUrl) {
          if (debug) details.push({ product_id: m.product_id, zoho_item_id: m.zoho_inventory_item_id, reason: 'uploadFailed' })
          continue
        }

        const { error } = await supabaseAdmin
          .from('products')
          .update({ image_url: imageUrl, updated_at: new Date().toISOString() })
          .eq('id', m.product_id)
        if (!error) {
          updated++
          if (debug) details.push({ product_id: m.product_id, zoho_item_id: m.zoho_inventory_item_id, reason: 'ok' })
        } else if (debug) {
          details.push({ product_id: m.product_id, zoho_item_id: m.zoho_inventory_item_id, reason: 'dbError' })
        }
      } catch (err) {
        if (debug) {
          details.push({
            product_id: m.product_id,
            zoho_item_id: m.zoho_inventory_item_id,
            reason: err instanceof Error ? err.message : 'error',
          })
        }
      }
    }

    const body: { updated: number; total: number; details?: typeof details; hint?: string } = {
      updated,
      total: mappings?.length ?? 0,
    }
    if (debug) {
      body.details = details
      const noDocs = details.filter((d) => d.reason === 'noDocuments').length
      if (noDocs > 0) {
        body.hint = `${noDocs} Zoho items have no images. Add images in Zoho Inventory, or use "Sync from Inventory" for items that already have images in Zoho.`
      }
    }

    return NextResponse.json(body)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Sync failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
