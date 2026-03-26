-- Phone OTP verification
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN DEFAULT FALSE;

-- Temporary OTP storage (cleaned up after verification or expiry)
CREATE TABLE IF NOT EXISTS phone_otps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  phone TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phone_otps_phone ON phone_otps(phone);
CREATE INDEX IF NOT EXISTS idx_phone_otps_expires ON phone_otps(expires_at);

-- RLS: allow service role / anon to insert (API will use anon with rate limit)
-- For security, use a service role or Edge Function in production
ALTER TABLE phone_otps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow insert for otp creation" ON phone_otps
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow select for verification" ON phone_otps
  FOR SELECT USING (true);

CREATE POLICY "Allow delete after verify or cleanup" ON phone_otps
  FOR DELETE USING (true);
