-- Rental agreements: generated only after delivery + pro-rata paid
CREATE TABLE IF NOT EXISTS rental_agreements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SIGNED')),
  signed_at TIMESTAMPTZ,
  ip_address TEXT,
  pdf_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE rental_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own agreements" ON rental_agreements
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own agreements" ON rental_agreements
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own agreements (sign)" ON rental_agreements
  FOR UPDATE USING (auth.uid() = user_id);

CREATE INDEX idx_rental_agreements_order_id ON rental_agreements(order_id);
CREATE INDEX idx_rental_agreements_user_id ON rental_agreements(user_id);

-- Track pro-rata payment (for agreement eligibility)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pro_rata_paid_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_completed_at TIMESTAMPTZ;
