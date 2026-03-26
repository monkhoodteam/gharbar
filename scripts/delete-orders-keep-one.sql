-- Keep only order GHB-2602-3UW4 and delete all other orders (test cleanup).
-- Run this in Supabase Dashboard → SQL Editor.
-- Child rows (order_items, zoho_order_mapping, zoho_crm_deal_mapping, rental_agreements) are removed automatically via CASCADE.

DELETE FROM orders
WHERE order_number IS DISTINCT FROM 'GHB-2602-3UW4';
