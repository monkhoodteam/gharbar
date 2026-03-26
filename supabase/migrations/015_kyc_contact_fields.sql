-- KYC/Contact fields for Zoho CRM sync: father name, alternate phone, gov ID doc, selfie
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS father_name TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS alternate_phone TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS gov_id_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS selfie_url TEXT;
