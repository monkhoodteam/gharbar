-- Add order flow columns (run only if orders table exists)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_status TEXT DEFAULT 'BOOKED';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kyc_status TEXT DEFAULT 'NOT_STARTED';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_status TEXT DEFAULT 'ON_HOLD';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_date_status TEXT DEFAULT 'TENTATIVE';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_gst INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pro_rata_gst INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pro_rata_total INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payable_now_total INTEGER;

-- Allow users to update own orders (for KYC status submission)
CREATE POLICY "Users can update own orders" ON orders
  FOR UPDATE USING (auth.uid() = user_id);
