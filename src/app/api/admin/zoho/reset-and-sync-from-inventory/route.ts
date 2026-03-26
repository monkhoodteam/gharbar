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
  const { data: signed } = await supabaseAdmin.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .createSignedUrl(path, 31536000)
  if (signed?.signedUrl) return signed.signedUrl
  const { data: pub } = supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path)
  return pub.publicUrl
}

/** Delete all products (and mappings) then sync from Zoho Inventory. Zoho is source of truth. */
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

    // 1. Delete all products (mappings cascade via FK)
    const { error: delError } = await supabaseAdmin.from('products').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (delError) return NextResponse.json({ error: delError.message }, { status: 500 })

    // 2. Sync all items from Zoho Inventory
    let created = 0
    let imagesSynced = 0
    let itemsFetched = 0
    let page = 1
    let hasMore = true

    while (hasMore) {
      const { items, has_more } = await listInventoryItems(settings as ZohoSettings, page)
      itemsFetched += items.length

      for (const item of items) {
        if (String(item.status || '').toLowerCase() === 'inactive') continue

        const name = item.name || 'Unnamed'
        const price = Math.round(Number(item.rate) || 0)
        const description = (item.description || '').trim() || null

        // Fetch full item for type (Furniture/Appliances) and color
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
          /* skip image */
        }

        const insertRow: Record<string, unknown> = {
          name,
          description,
          price,
          category,
          ...(color && { color }),
          ...(imageUrl && { image_url: imageUrl }),
        }
        try {
          const { data: newProduct, error } = await supabaseAdmin
            .from('products')
            .insert(insertRow)
            .select('id')
            .single()
          if (error) throw error
          if (!newProduct) continue

          const { error: mapErr } = await supabaseAdmin.from('zoho_inventory_product_mapping').insert({
            product_id: newProduct.id,
            zoho_inventory_item_id: item.item_id,
          })
          if (!mapErr) {
            await supabaseAdmin.from('zoho_product_mapping').upsert(
              { product_id: newProduct.id, zoho_item_id: item.item_id },
              { onConflict: 'product_id' }
            )
            created++
          }
        } catch (insertErr: unknown) {
          const errMsg = insertErr instanceof Error ? insertErr.message : String(insertErr)
          if (/column "color"|does not exist/.test(errMsg)) {
            delete insertRow.color
            const { data: retryProduct, error: retryErr } = await supabaseAdmin
              .from('products')
              .insert(insertRow)
              .select('id')
              .single()
            if (!retryErr && retryProduct) {
              const { error: mapErr } = await supabaseAdmin.from('zoho_inventory_product_mapping').insert({
                product_id: retryProduct.id,
                zoho_inventory_item_id: item.item_id,
              })
              if (!mapErr) {
                await supabaseAdmin.from('zoho_product_mapping').upsert(
                  { product_id: retryProduct.id, zoho_item_id: item.item_id },
                  { onConflict: 'product_id' }
                )
                created++
              }
            }
          }
        }
      }

      hasMore = has_more
      page++
    }

    return NextResponse.json({
      created,
      imagesSynced,
      itemsFetched,
      message: itemsFetched === 0
        ? 'No items in Zoho Inventory. Add items in Zoho first.'
        : `Reset complete. ${created} products synced from ${itemsFetched} Zoho items.`,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Reset and sync failed'
    const hint = /access denied|invalid token|token expired/i.test(msg)
      ? ' Try reconnecting Zoho at /admin/zoho'
      : ''
    return NextResponse.json({ error: msg + hint }, { status: 500 })
  }
}
