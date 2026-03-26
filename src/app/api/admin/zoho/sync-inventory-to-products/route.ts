import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import {
  listInventoryItems,
  getInventoryItem,
  getInventoryItemImage,
  mapZohoItemToCategoryAndColor,
} from '@/lib/zohoInventory'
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
  // Use signed URL (1 year) - works even if bucket is private
  const { data: signed } = await supabaseAdmin.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .createSignedUrl(path, 31536000)
  if (signed?.signedUrl) return signed.signedUrl
  const { data: pub } = supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path)
  return pub.publicUrl
}

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !isAdminEmail(user.email ?? undefined)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

    const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
    if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })

    const { data: mappings } = await supabaseAdmin
      .from('zoho_inventory_product_mapping')
      .select('product_id, zoho_inventory_item_id')
    const zohoToProduct = new Map<string, string>()
    for (const m of mappings || []) {
      zohoToProduct.set(m.zoho_inventory_item_id, m.product_id)
    }

    let created = 0
    let updated = 0
    let imagesSynced = 0
    let page = 1
    let hasMore = true

    while (hasMore) {
      const { items, has_more } = await listInventoryItems(settings as ZohoSettings, page)

      for (const item of items) {
        if (item.status === 'inactive') continue

        const productId = zohoToProduct.get(item.item_id)
        const price = Math.round(Number(item.rate) || 0)
        const name = item.name || 'Unnamed'
        const description = (item.description || '').trim() || null

        const fullItem = await getInventoryItem(settings as ZohoSettings, item.item_id)
        const { category, color } = mapZohoItemToCategoryAndColor(fullItem)

        let imageUrl: string | null = null
        try {
          const img = await getInventoryItemImage(settings as ZohoSettings, item.item_id)
          if (img) {
            imageUrl = await uploadProductImage(item.item_id, img.buffer, img.ext)
            if (imageUrl) imagesSynced++
          }
        } catch {
          // Skip image on error
        }

        const row = {
          name,
          description,
          price,
          category,
          color: color || null,
          updated_at: new Date().toISOString(),
          ...(imageUrl && { image_url: imageUrl }),
        }

        if (productId) {
          const { error } = await supabaseAdmin.from('products').update(row).eq('id', productId)
          if (!error) updated++
          // Keep Books mapping in sync so checkout can use existing Zoho Books item (same ID as Inventory in linked org)
          await supabaseAdmin.from('zoho_product_mapping').upsert(
            { product_id: productId, zoho_item_id: item.item_id },
            { onConflict: 'product_id' }
          )
        } else {
          const { data: newProduct, error } = await supabaseAdmin
            .from('products')
            .insert({
              name,
              description,
              price,
              category,
              color: color || null,
              ...(imageUrl && { image_url: imageUrl }),
            })
            .select('id')
            .single()
          if (!error && newProduct) {
            await supabaseAdmin.from('zoho_inventory_product_mapping').insert({
              product_id: newProduct.id,
              zoho_inventory_item_id: item.item_id,
            })
            // So checkout finds existing Zoho Books item instead of creating duplicate (Books/Inventory share item IDs)
            await supabaseAdmin.from('zoho_product_mapping').upsert(
              { product_id: newProduct.id, zoho_item_id: item.item_id },
              { onConflict: 'product_id' }
            )
            created++
          }
        }
      }

      hasMore = has_more
      page++
    }

    return NextResponse.json({ created, updated, imagesSynced })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Sync failed'
    const hint = /access denied|invalid token|token expired/i.test(msg)
      ? ' Try reconnecting Zoho at /admin/zoho'
      : ''
    return NextResponse.json({ error: msg + hint }, { status: 500 })
  }
}
