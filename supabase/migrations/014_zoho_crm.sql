-- Zoho CRM integration - order to Deal mapping
-- Add scope ZohoCRM.modules.ALL when connecting Zoho

CREATE TABLE IF NOT EXISTS zoho_crm_contact_mapping (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  zoho_crm_contact_id TEXT NOT NULL,
  PRIMARY KEY (user_id)
);

CREATE TABLE IF NOT EXISTS zoho_crm_deal_mapping (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  zoho_crm_deal_id TEXT NOT NULL,
  PRIMARY KEY (order_id)
);
