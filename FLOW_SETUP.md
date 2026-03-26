# Order, Payment, GST, KYC & Delivery Flow Setup

## Run migrations in Supabase SQL Editor

### Migration 004 – Order flow columns

```sql
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_status TEXT DEFAULT 'BOOKED';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kyc_status TEXT DEFAULT 'NOT_STARTED';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_status TEXT DEFAULT 'ON_HOLD';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_date_status TEXT DEFAULT 'TENTATIVE';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_gst INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pro_rata_gst INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pro_rata_total INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payable_now_total INTEGER;

CREATE POLICY "Users can update own orders" ON orders
  FOR UPDATE USING (auth.uid() = user_id);
```

(If the last policy already exists, skip it or run: `DROP POLICY IF EXISTS "Users can update own orders" ON orders;` first.)

---

## Flow summary

| Step | Action |
|------|--------|
| 1 | User selects delivery date (order_date + 2 to + 15 days) |
| 2 | Cart shows: Security deposit (no GST), Delivery + GST, Pro-rata rent + GST at delivery |
| 3 | User pays online: Security deposit + Delivery charges + GST on delivery |
| 4 | Order created: status=BOOKED, kyc_status=NOT_STARTED, delivery_status=ON_HOLD |
| 5 | User redirected to KYC (“KYC is mandatory to process delivery…”) |
| 6 | User submits KYC → order kyc_status = SUBMITTED |
| 7 | Admin approves KYC → kyc_status=APPROVED, delivery_status=READY_FOR_DELIVERY |
| 8 | Delivery within 24 hours → delivery_status=DELIVERED, order_status=ACTIVE |
| 9 | Pro-rata rent + GST collected at delivery |

---

## Admin: Approve KYC (for testing)

```sql
UPDATE orders 
SET kyc_status = 'APPROVED', 
    delivery_status = 'READY_FOR_DELIVERY', 
    delivery_date_status = 'CONFIRMED' 
WHERE order_number = 'GHB-2502-XXXX';
```

(Replace `GHB-2502-XXXX` with the actual order number.)
