# Zoho CRM Customization for Gharbar

Align the Contact module with the website so KYC and order data sync correctly.

---

## End-to-end flow (order → pay → KYC → approve/reject in CRM)

1. **Customer places order and pays** (checkout)  
   The app creates the order and **syncs to Zoho CRM**: a **Contact** (with name, phone, email, address, etc.) and a **Deal** (linked to that Contact, with order amount and details) are created. So the order and payables are reflected in CRM immediately.

2. **Customer completes KYC** (uploads documents, submits on the website)  
   After the customer submits KYC, the app **updates the same Contact** in CRM with the latest KYC data (documents, IDs, addresses, status). You see everything in **one Contact** in Zoho.

3. **You approve or reject KYC from the Contact in CRM**  
   In Zoho CRM, open that **Contact**, set **KYC Status** to **Approve** or **Reject**, and save. The app (via webhook) updates the user’s profile and their orders on the website. You do **not** need to open the Gharbar admin to approve/reject.

**Summary:** Order and payment → reflected in CRM (Contact + Deal). KYC data → visible in the same Contact after the customer submits. Approve/reject → done from the Contact in CRM.

---

## 1. Contacts module – KYC & contact fields

### Standard fields (built-in)

The app uses: **First_Name**, **Last_Name**, **Email**, **Phone** (sent in WhatsApp format, e.g. 91XXXXXXXXXX), **Mailing_Street**, **Mailing_City**, **Mailing_State**, **Mailing_Zip** (all set from the **delivery/shipping** address).

**Address mapping (app → CRM):**
- **Delivery address** in the app (checkout shipping / profile “shipping” fields: address line 1 & 2, city, state, pincode) → **Shipping Address** in CRM (**Shipping_Address**, and if you add them: **Shipping_Street**, **Shipping_City**, **Shipping_State**, **Shipping_Code**, **Shipping_Country**).
- **Permanent address** in the app → **Permanent Address** in CRM (**Permanent_Address**, and optionally **Permanent_Street**, **Permanent_City**, **Permanent_State**, **Permanent_Code**, **Permanent_Country**).

### Custom fields – matched to your Zoho API names

| Your field in Zoho | API name (app uses this) | Type in Zoho |
|--------------------|---------------------------|--------------|
| User ID | `User_ID` | Single Line |
| Phone | `Phone` | Phone *(app sends number in WhatsApp format, e.g. 91XXXXXXXXXX)* |
| Alt Phone | `Alt_Phone` | Phone |
| College | `College` | Single Line |
| Father Name | `Father_Name` | Single Line |
| Shipping Address | `Shipping_Address` | Multi Line (Small) |
| Permanent Address | `Permanent_Address` | Multi Line (Small) |
| Govt ID (document URL) | `Govt_ID` | URL |
| College ID | `College_ID` | URL |
| House Rent Agreement | `House_Rent_Agreement` | URL |
| Photo (selfie) | `Photo` | URL |
| KYC Status | `KYC_Status` | Pick List |
| ID Type | `ID_Type` | Single Line / Pick List |
| ID Number | `ID_Number` | Single Line |
| Gov ID Verified | `Gov_ID_Verified` | Checkbox |

### KYC Status picklist

The website uses: **pending**, **verified**, **rejected**. The app maps them to your Zoho picklist:

- **verified** → **Approve**
- **rejected** → **Reject**
- **pending** → **Pending**

So your **KYC Status** picklist must include: **Pending**, **Approve**, **Reject**. Add **Pending** if you only had Approve/Reject.

Address is sent only as full text to **Shipping_Address** and **Permanent_Address** (Multi Line). No compound subfields are sent.

If delivery/permanent address from the app still doesn’t appear in CRM after “Sync to CRM”, check in Zoho: **Setup → Developer Hub → APIs and SDKs → API Names → Contacts → Fields**. Confirm the field API names are exactly **Shipping_Address** and **Permanent_Address** (they can differ if the field was renamed).

### Where KYC data is stored (full two-way sync)

Every KYC field is synced both ways (app ↔ CRM). Storage:

| Data | App (Supabase) | CRM Contact (Zoho API name) |
|------|----------------|-----------------------------|
| Customer ID | `user_profiles.customer_id` | `User_ID` |
| First / Last name | `first_name`, `last_name`, `full_name` | `First_Name`, `Last_Name` |
| Email, Phone | `email`, `phone`, `alternate_phone` | `Email`, `Phone`, `Alt_Phone` / `Alt_Number` |
| Delivery address | `address_line1`, `address_line2`, `city`, `state`, `pincode` | `Shipping_Address`, `Mailing_*` |
| Permanent address | `permanent_address_line1`, `permanent_city`, `permanent_state`, `permanent_pincode` | `Permanent_Address` |
| College, Father name | `college_name`, `father_name` | `College`, `Father_Name` |
| ID type & number | `id_type`, `id_number` | `ID_Type`, `ID_Number` |
| Govt ID (document) | `gov_id_url` *(URL string)* | `Govt_ID` (URL) |
| College ID (document) | `college_id_url` *(URL string)* | `College_ID` (URL) |
| House rent agreement | `house_rent_agreement_url` *(URL string)* | `House_Rent_Agreement` (URL) |
| Photo (selfie) | `selfie_url` *(URL string)* | `Photo` (URL) |
| Gov ID verified | `gov_id_verified` *(boolean)* | `Gov_ID_Verified` (checkbox) |
| KYC status | `status` *(pending/verified/rejected)* | `KYC_Status` (Pending/Approve/Reject) |

**Document “IDs” (Govt ID, College ID, House Rent, Photo):** In the app they are stored as **URLs** (text) in `user_profiles`. The customer can upload files in the app (stored in Supabase Storage); the app saves the file URL in these columns and syncs that URL to CRM. If you paste or set a document URL in the CRM Contact, the webhook syncs it back to the app and we store it in the same URL columns. So both sides always hold the same URL value.

---

## 2. Deals module

**Standard / custom fields:** Order_Number, Delivery_Date, KYC_Status, Delivery_Status, Items_Summary, Pro_Rata_Total, Payable_Now_Total, KYC_Rejection_Reason, Zoho_Books_Sales_Order_ID, **Zoho_Books_Invoice_1_ID** (advance invoice), **Zoho_Books_Invoice_2_ID** (pro-rata invoice).

**Order-to-billing stages:** Use these picklist values so the app can set Deal stage correctly:
- **Advance Paid** – advance payment received (Security Deposit + Delivery Fee); Invoice #1 created and marked PAID in Zoho Books.
- **Delivered – Rent Due** – delivery completed; Invoice #2 (pro-rata rent) created in Zoho Books.

See the rest of this doc or previous version for other Deal custom fields.

---

## 3. Edit Contact in CRM → updates app profile (CRM → app)

When you **edit a Contact** in Zoho CRM and save, the app updates that customer’s **profile** so the next time they log in they see the CRM data. Synced fields: **First Name, Last Name**, **Email**, **Phone**, **Alt Phone**, **Mailing/Shipping Address**, **Permanent Address**, **College**, **Father Name**, and **KYC Status** (which also updates profile status and SUBMITTED orders when Approve/Reject). This requires the webhook (section 4) and a **public app URL** (not localhost).

---

## 4. Manage KYC from Zoho Contact (no need to open Admin)

You can approve or reject KYC from Zoho CRM instead of the Gharbar admin:

1. Open the **Contact** in Zoho CRM (the contact must already exist and be linked from an order/sync).
2. Change the **KYC Status** field to **Approve** or **Reject** (or **Pending** to set back to pending).
3. Save the Contact.

The app will then update the user’s profile and their **SUBMITTED** orders to match:
- **Approve** → profile `verified`, orders `kyc_status = APPROVED`, `kyc_approved_at` set, delivery status `SCHEDULED`.
- **Reject** → profile `rejected`, orders `kyc_status = REJECTED`, rejection reason set.
- **Pending** → profile `pending` (orders left as-is).

**Requirement:** Enable a **webhook** for the **Contacts** module so Zoho notifies the app when a Contact is edited. See section 5, or the **step-by-step guide**: [ZOHO_CRM_WEBHOOK_SETUP.md](./ZOHO_CRM_WEBHOOK_SETUP.md).

---

## 5. Webhook setup (for CRM ↔ app sync and Deal → Order sync)

**Step-by-step guide:** See **[ZOHO_CRM_WEBHOOK_SETUP.md](./ZOHO_CRM_WEBHOOK_SETUP.md)** for a full walkthrough.

Short version — register a watch on **Contacts** and **Deals** so the app can react to changes in Zoho:

1. Use the Zoho CRM API to create a watch (e.g. with Postman or a small script), or use Zoho’s developer console if available.
2. **Endpoint:** `POST https://www.zohoapis.in/crm/v5/actions/watch` (use your datacenter: `.in`, `.com`, etc.).
3. **Headers:** `Authorization: Zoho-oauthtoken YOUR_ACCESS_TOKEN`
4. **Body (Contacts – for KYC from Zoho):**
   ```json
   {
     "watch": [{
       "channel_id": "gharbar-contacts",
       "events": ["Contacts.edit"],
       "notify_url": "https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm",
       "return_affected_field_values": true
     }]
   }
   ```
5. Do the same for **Deals** with `"events": ["Deals.edit"]` and e.g. `"channel_id": "gharbar-deals"` so Deal stage changes still update orders.

Replace `YOUR_APP_DOMAIN` with your live app URL (e.g. `https://gharbar.example.com`). Optional: add `"token": "YOUR_SECRET"` in the body and set `ZOHO_CRM_WEBHOOK_TOKEN=YOUR_SECRET` in `.env.local` to verify webhook requests.

---

## 5. When data is sent (app → Zoho)

- **On order/checkout (customer pays):** Contact is created/updated (User_ID = GBRU-mmyy-xxxx); Deal is created with stage **Advance Paid**. In Zoho Books: one Sales Order (Security Deposit + Delivery Fee + Monthly Rent), then Invoice #1 (Security Deposit + Delivery Fee only) is created and marked PAID. Invoice #1 ID is stored on the Deal (**Zoho_Books_Invoice_1_ID**).
- **When customer submits KYC:** The same Contact is updated with the latest profile and KYC data (documents, addresses, etc.) so you see it all in one Contact.
- **On KYC approve/reject in Admin:** Contact’s KYC Status (and related fields) is updated in Zoho.
- **When delivery is confirmed (Admin marks “Delivered”):** Zoho Books Invoice #2 (pro-rata monthly rent) is created; Deal stage is set to **Delivered – Rent Due** and **Zoho_Books_Invoice_2_ID** is stored on the Deal.
- **Admin “Sync to CRM”:** Same Contact + Deal payload is sent again.

Ensure each custom field’s **API name** in Zoho matches the table above so the website can fill it.
