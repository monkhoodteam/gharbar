# KYC & Rental Agreement Setup

## Overview

- **KYC** is mandatory after order booking. Delivery is blocked until KYC is approved.
- **Rental Agreement** is generated only after delivery + pro-rata rent paid. User must sign digitally.

## Migrations

Run migrations in order:

1. `001_orders.sql` – Orders, order_items
2. `002_order_number.sql` – Order number column
3. `003_kyc.sql` – user_profiles (basic KYC)
4. `004_order_flow.sql` – Order flow columns (kyc_status, delivery_status, etc.)
5. `005_kyc_extended.sql` – Extended KYC (college, addresses, documents)
6. `006_rental_agreements.sql` – Rental agreements table
7. `007_storage_kyc.sql` – Storage bucket for KYC documents
8. `008_phone_otp.sql` – Phone OTP verification

## Storage Bucket

Create a storage bucket in Supabase:

1. Go to **Storage** → **New bucket**
2. Name: `kyc-documents`
3. Public: **true** (or false + use signed URLs)
4. Run `007_storage_kyc.sql` for RLS policies

## KYC Data Collected

- **Basic:** Full name, phone, email, college name
- **Delivery address:** Line1, line2, city, state, pincode
- **Permanent address:** Same fields
- **ID:** Aadhaar or PAN with OTP (demo: use `123456`)
- **College ID:** Upload image/PDF
- **House Rent Agreement:** Upload image/PDF (mandatory)

## KYC Status Flow

- `NOT_STARTED` → `SUBMITTED` (on KYC submit) → `APPROVED` or `REJECTED` (admin)

## Rental Agreement

- Eligibility: `delivery_completed_at` and `pro_rata_paid_at` must be set on the order
- For testing: run `UPDATE orders SET delivery_completed_at = NOW(), pro_rata_paid_at = NOW() WHERE id = '...'`
- User previews agreement, checks "I agree", signs → PDF generated and downloadable

## Phone OTP Verification

- Users must verify their phone with OTP before submitting KYC.
- **Demo mode** (no Twilio): Use OTP `123456` for any phone.
- **Production**: Add to `.env.local`:
  - `TWILIO_ACCOUNT_SID`
  - `TWILIO_AUTH_TOKEN`
  - `TWILIO_PHONE_NUMBER` (Twilio number for sending SMS)

## Admin KYC Review

- Navigate to **Admin** (or `/admin/kyc`) when logged in
- View submitted KYC details and documents
- Approve or reject (rejection requires a reason)
