-- Add order_number column for human-readable ID (GHB-YYMM-XXXX)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_number TEXT UNIQUE;

-- Backfill existing orders with a placeholder (optional - run only if you have existing data)
-- UPDATE orders SET order_number = 'GHB-' || TO_CHAR(created_at, 'YYMM') || '-' || UPPER(SUBSTRING(id::text, 1, 4)) WHERE order_number IS NULL;
