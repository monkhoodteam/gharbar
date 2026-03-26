import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import { createOrUpdateInventoryItem } from '@/lib/zohoInventory'
import type { ZohoSettings } from '@/lib/zohoBooks'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

  const { product_id: productId } = await request.json()
  if (!productId) return NextResponse.json({ error: 'product_id required' }, { status: 400 })

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })

  const { data: product } = await supabaseAdmin.from('products').select('*').eq('id', productId).single()
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const { data: mapping } = await supabaseAdmin
    .from('zoho_inventory_product_mapping')
    .select('zoho_inventory_item_id')
    .eq('product_id', productId)
    .single()

  const zohoId = await createOrUpdateInventoryItem(
    settings as ZohoSettings,
    mapping?.zoho_inventory_item_id ?? null,
    {
      name: product.name,
      description: product.description || product.name,
      rate: product.price,
      sku: `GHB-${product.id.slice(0, 8)}`,
    }
  )

  await supabaseAdmin.from('zoho_inventory_product_mapping').upsert(
    { product_id: productId, zoho_inventory_item_id: zohoId },
    { onConflict: 'product_id' }
  )

  return NextResponse.json({ zoho_inventory_item_id: zohoId })
}
