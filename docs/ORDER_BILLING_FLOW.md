# Order-to-Billing Flow (Zoho CRM + Zoho Books)

Split-payment flow: advance at order placement, pro-rata rent at delivery. **User_ID** (GBRU-mmyy-xxxx from `user_profiles.customer_id`) is the primary reference across CRM and Books.

---

## Steps

### Step 1 – Order placement (advance payment success)

- Create or update **Zoho CRM Contact** (exact API names: User_ID, First_Name, Last_Name, etc.).
- Create **Zoho CRM Deal** with:
  - **Stage = "Advance Paid"**
  - **Deal Amount** = Security Deposit + Delivery Fee + Monthly Rent (reference).

### Step 2 – Zoho Books Sales Order

- One **Sales Order** per order:
  - Customer = Books contact (mapped via User_ID / `user_id`).
  - Line items: **Security Deposit** (non-taxable), **Delivery Fee** (taxable), **Monthly Rent** (reference only).
  - Status set to Confirmed when the API supports it.

### Step 3 – Invoice #1 (advance)

- Create **Invoice #1** in Zoho Books with **only** Security Deposit + Delivery Fee.
- Mark invoice as **PAID** (customer payment recorded).
- Store **Invoice #1 ID** on the CRM Deal (**Zoho_Books_Invoice_1_ID**).

### Step 4 – Delivery (triggered when delivery is confirmed)

- **Pro-rata rent** = `(Monthly_Rent / Days_in_Month) × Remaining_Days_From_Delivery`.
- Create **Invoice #2** in Zoho Books: single line = Pro-rata Monthly Rent; Invoice Date = Due Date = Delivery Date.
- Update CRM Deal: **Stage = "Delivered – Rent Due"**, **Zoho_Books_Invoice_2_ID** = Invoice #2 ID.
- If Books invoice creation fails, the Deal stage is **not** updated (rollback).

---

## How it’s triggered

- **Advance flow (Steps 1–3):** Run automatically after checkout when the order is created. You can also call **POST /api/orders/[orderId]/advance-payment-success** (e.g. from a payment gateway webhook).
- **Delivery flow (Step 4):** Run automatically when an admin marks the order as delivered (sets `delivery_completed_at` in **PATCH /api/admin/orders/[id]**). Idempotent: if Invoice #2 was already created, it is not created again.

---

## Output IDs

- **Advance flow:** `crmContactId`, `crmDealId`, `zohoBooksSalesOrderId`, `invoice1Id`.
- **Delivery flow:** `crmDealId`, `invoice2Id`.

All Zoho Books response IDs are logged for audit.

---

## CRM Deal custom fields

Ensure these exist in your Zoho Deals module (exact API names):

- **Zoho_Books_Sales_Order_ID**
- **Zoho_Books_Invoice_1_ID**
- **Zoho_Books_Invoice_2_ID**

Deal stage picklist must include: **Advance Paid**, **Delivered – Rent Due**.

---

## Implementation

- **Advance:** `src/lib/orderToBillingFlow.ts` → `runAdvancePaymentFlow({ orderId })`.
- **Delivery:** `runDeliveryRentFlow(orderId, deliveryDate?)`.
- **Zoho Books:** `createInvoice`, `createCustomerPayment`, `createSalesOrder`, `confirmSalesOrder` in `src/lib/zohoBooks.ts`.
- **CRM:** `createOrGetCrmContact`, `createCrmDeal`, `updateCrmDeal` (with Invoice IDs) in `src/lib/zohoCrm.ts`.
