import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseServer'
import { supabaseAdmin, isAdminEmail } from '@/lib/supabaseAdmin'
import {
  createOrGetInventoryContact,
  createOrUpdateInventoryItem,
  createInventorySalesOrder,
} from '@/lib/zohoInventory'
import type { ZohoSettings } from '@/lib/zohoBooks'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email ?? undefined)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'DB not configured' }, { status: 500 })

  const { order_id: orderId } = await request.json()
  if (!orderId) return NextResponse.json({ error: 'order_id required' }, { status: 400 })

  const { data: settings } = await supabaseAdmin.from('zoho_settings').select('*').limit(1).single()
  if (!settings) return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .single()

  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

  const { data: profile } = await supabaseAdmin
    .from('user_profiles')
    .select('full_name, email, phone, address_line1, city, state, pincode')
    .eq('user_id', order.user_id)
    .single()

  const items = order.order_items || []

  const contactZohoId = await createOrGetInventoryContact(
    settings as ZohoSettings,
    (
      await supabaseAdmin
        .from('zoho_inventory_contact_mapping')
        .select('zoho_inventory_contact_id')
        .eq('user_id', order.user_id)
        .single()
    ).data?.zoho_inventory_contact_id ?? null,
    {
      name: profile?.full_name || 'Customer',
      email: profile?.email,
      phone: profile?.phone,
      address: profile?.address_line1,
      city: profile?.city,
      state: profile?.state,
      zip: profile?.pincode,
    }
  )

  await supabaseAdmin.from('zoho_inventory_contact_mapping').upsert(
    { user_id: order.user_id, zoho_inventory_contact_id: contactZohoId },
    { onConflict: 'user_id' }
  )

  const lineItems: { item_id: string; name: string; quantity: number; rate: number }[] = []

  for (const oi of items) {
    let zohoItemId = (
      await supabaseAdmin
        .from('zoho_inventory_product_mapping')
        .select('zoho_inventory_item_id')
        .eq('product_id', oi.product_id)
        .single()
    ).data?.zoho_inventory_item_id

    if (!zohoItemId) {
      const { data: prod } = await supabaseAdmin.from('products').select('*').eq('id', oi.product_id).single()
      if (prod) {
        zohoItemId = await createOrUpdateInventoryItem(settings as ZohoSettings, null, {
          name: prod.name,
          description: prod.description || prod.name,
          rate: prod.price,
          sku: `GHB-${prod.id.slice(0, 8)}`,
        })
        await supabaseAdmin.from('zoho_inventory_product_mapping').upsert(
          { product_id: prod.id, zoho_inventory_item_id: zohoItemId },
          { onConflict: 'product_id' }
        )
      } else {
        zohoItemId = await createOrUpdateInventoryItem(settings as ZohoSettings, null, {
          name: oi.product_name,
          rate: oi.monthly_rent,
          sku: `GHB-${String(oi.product_id).slice(0, 8) || 'item'}`,
        })
      }
    }

    lineItems.push({
      item_id: zohoItemId,
      name: oi.product_name,
      quantity: oi.quantity,
      rate: oi.monthly_rent,
    })
  }

  if (lineItems.length === 0) return NextResponse.json({ error: 'No line items' }, { status: 400 })

  const zohoSalesOrderId = await createInventorySalesOrder(settings as ZohoSettings, {
    customer_id: contactZohoId,
    reference_number: order.order_number || order.id,
    line_items: lineItems,
    notes: `Gharbar rental order ${order.order_number || order.id}. Delivery: ${order.delivery_date || 'TBD'}`,
  })

  await supabaseAdmin.from('zoho_inventory_order_mapping').upsert(
    { order_id: orderId, zoho_inventory_sales_order_id: zohoSalesOrderId },
    { onConflict: 'order_id' }
  )

  return NextResponse.json({ zoho_inventory_sales_order_id: zohoSalesOrderId })
}
