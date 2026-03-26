-- Customer reference ID (GBRU-mmyy-xxxx) and separate first/last name for checkout/CRM
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS customer_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT;

COMMENT ON COLUMN user_profiles.customer_id IS 'Display ID format GBRU-mmyy-xxxx, synced to Zoho Contact User_ID';
COMMENT ON COLUMN user_profiles.first_name IS 'First name from checkout';
COMMENT ON COLUMN user_profiles.last_name IS 'Last name from checkout';
