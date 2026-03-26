-- Add color column for Zoho Inventory sync (Furniture/Appliances, color, etc.)
ALTER TABLE products ADD COLUMN IF NOT EXISTS color TEXT;
