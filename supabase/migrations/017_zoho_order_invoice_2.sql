-- Store Zoho Books Invoice #2 (pro-rata rent) per order for idempotent delivery flow
ALTER TABLE zoho_order_mapping
  ADD COLUMN IF NOT EXISTS zoho_invoice_2_id TEXT;
