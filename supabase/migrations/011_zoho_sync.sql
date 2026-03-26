-- Zoho Books integration - OAuth tokens and sync mappings
CREATE TABLE IF NOT EXISTS zoho_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  refresh_token TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  access_token TEXT,
  access_token_expires_at TIMESTAMPTZ,
  datacenter TEXT DEFAULT 'com' CHECK (datacenter IN ('com', 'in', 'eu', 'com.au')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Product to Zoho Item mapping (Gharbar product_id -> Zoho item_id)
CREATE TABLE IF NOT EXISTS zoho_product_mapping (
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  zoho_item_id TEXT NOT NULL,
  PRIMARY KEY (product_id)
);

-- Order to Zoho Sales Order mapping
CREATE TABLE IF NOT EXISTS zoho_order_mapping (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  zoho_sales_order_id TEXT NOT NULL,
  PRIMARY KEY (order_id)
);

-- Contact (user) to Zoho contact mapping
CREATE TABLE IF NOT EXISTS zoho_contact_mapping (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  zoho_contact_id TEXT NOT NULL,
  PRIMARY KEY (user_id)
);
