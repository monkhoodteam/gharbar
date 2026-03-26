-- Zoho Inventory integration - product and order mappings
-- Uses same zoho_settings OAuth; add scope ZohoInventory.fullaccess.all when connecting

-- Product to Zoho Inventory Item mapping (separate from Books - Inventory has its own item IDs)
CREATE TABLE IF NOT EXISTS zoho_inventory_product_mapping (
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  zoho_inventory_item_id TEXT NOT NULL,
  PRIMARY KEY (product_id)
);

-- Order to Zoho Inventory Sales Order mapping
CREATE TABLE IF NOT EXISTS zoho_inventory_order_mapping (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  zoho_inventory_sales_order_id TEXT NOT NULL,
  PRIMARY KEY (order_id)
);

-- Contact mapping for Inventory (Inventory has separate contacts from Books)
CREATE TABLE IF NOT EXISTS zoho_inventory_contact_mapping (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  zoho_inventory_contact_id TEXT NOT NULL,
  PRIMARY KEY (user_id)
);
