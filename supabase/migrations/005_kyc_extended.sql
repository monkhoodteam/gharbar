-- Extended KYC schema for Gharbar
-- Adds: college_name, email, delivery + permanent addresses, gov ID verification,
-- college_id upload, house_rent_agreement upload

-- Add new columns to user_profiles (existing: full_name, phone, address_line1/2, city, state, pincode, id_type, id_number)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS college_name TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS gov_id_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS college_id_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS house_rent_agreement_url TEXT;

-- Permanent address (existing address = delivery address)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS permanent_address_line1 TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS permanent_address_line2 TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS permanent_city TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS permanent_state TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS permanent_pincode TEXT;

-- id_type: form restricts to aadhaar/pan. DB allows both for backward compatibility.

-- Orders: rejection reason for KYC
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kyc_rejection_reason TEXT;

-- Storage bucket for KYC documents (run in Supabase SQL editor if RLS needed)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('kyc-documents', 'kyc-documents', false);
-- Policy: Users can upload to own folder, admins can read
