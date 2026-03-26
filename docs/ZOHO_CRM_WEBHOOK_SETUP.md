# Step-by-step: Zoho CRM webhook (watch) setup

This guide helps you register a **watch** so Zoho CRM notifies your app when a **Contact** or **Deal** is edited. Then you can approve/reject KYC from the Contact and have Deal stage changes update orders.

---

## Prerequisites

- Your Gharbar app is deployed and reachable at a **public URL** (e.g. `https://gharbar.example.com`).  
  Webhooks will **not** work with `http://localhost`.
- Zoho CRM is connected (you have a refresh token and can sync to CRM from the app).

---

## Step 1: Add the notifications scope to your Zoho client

The watch API needs the scope **`ZohoCRM.notifications.CREATE`** (or **`ZohoCRM.notifications.ALL`**).

1. Go to **Zoho API Console**:  
   - India: [https://api-console.zoho.in](https://api-console.zoho.in)  
   - US: [https://api-console.zoho.com](https://api-console.zoho.com)  
   Use the same region as your CRM (e.g. India if you use ZOHO_CRM_DATACENTER=in).

2. Open your **Client** (the one whose **Refresh Token** you use for CRM — e.g. the “Self Client” or the main Zoho client).

3. Under **Scopes**, add:
   - **ZohoCRM.notifications.CREATE**  
   or  
   - **ZohoCRM.notifications.ALL**

4. Save the client.

5. **If this client already had a refresh token:**  
   You must generate a **new refresh token** after adding the scope (the old one won’t include notifications).  
   - For a **Self Client**: use “Generate new code” and then exchange the code for a new refresh token (e.g. via your app’s “Exchange code” flow or the token exchange API).  
   - Put the new **refresh_token** in `.env` (e.g. `ZOHO_CRM_REFRESH_TOKEN`).  
   Then continue to Step 2.

---

## Step 2: Get a fresh access token

Zoho’s watch API needs an **access token** in the request header.

**Option A – From your app (easiest if you have an admin endpoint):**

1. Log in to your app as an **admin**.
2. Open:  
   `https://YOUR_APP_DOMAIN/api/admin/zoho/crm-token-test`  
   (replace `YOUR_APP_DOMAIN` with your real domain).
3. In the JSON response, find **`zohoResponse`** → **`access_token`**.
4. Copy the **access_token** value (long string). You’ll use it in Step 4.

**Option B – With Postman (or any HTTP client):**

1. **POST** request to (choose your region):
   - India: `https://accounts.zoho.in/oauth/v2/token`
   - US: `https://accounts.zoho.com/oauth/v2/token`
2. **Body** type: **x-www-form-urlencoded**  
   Add:
   - `refresh_token` = your Zoho CRM refresh token (from `.env`: `ZOHO_CRM_REFRESH_TOKEN`)
   - `client_id` = your Zoho client ID
   - `client_secret` = your Zoho client secret
   - `grant_type` = `refresh_token`
3. Send the request. In the response, copy **`access_token`**.

Use this access token in **Step 4** (it’s valid for about 1 hour).

---

## Step 3: Choose your API domain

Use the **same region** as your Zoho CRM:

| Region | API domain |
|--------|------------|
| India  | `https://www.zohoapis.in` |
| US     | `https://www.zohoapis.com` |
| EU     | `https://www.zohoapis.eu` |
| Australia | `https://www.zohoapis.com.au` |

Your **watch** URL will be:

**`POST`**  
**`{api-domain}/crm/v5/actions/watch`**

Example for India:  
**`https://www.zohoapis.in/crm/v5/actions/watch`**

---

## Step 4: Create the watch (Contacts + Deals)

Send **one** **POST** request that subscribes to both **Contacts.edit** and **Deals.edit**.

1. **URL:**  
   `https://www.zohoapis.in/crm/v5/actions/watch`  
   (replace with your region if not India).

2. **Method:** **POST**

3. **Headers:**
   - **Authorization:** `Zoho-oauthtoken PASTE_ACCESS_TOKEN_HERE`  
     (paste the access token from Step 2, no comma after it).
   - **Content-Type:** `application/json`

4. **Body (raw JSON):**

Replace `https://YOUR_APP_DOMAIN` with your real app URL (e.g. `https://gharbar.example.com`). Do **not** use `http://localhost`.

```json
{
  "watch": [
    {
      "channel_id": "gharbar-contacts",
      "events": ["Contacts.edit"],
      "notify_url": "https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm",
      "return_affected_field_values": true
    },
    {
      "channel_id": "gharbar-deals",
      "events": ["Deals.edit"],
      "notify_url": "https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm",
      "return_affected_field_values": true
    }
  ]
}
```

Optional (recommended for production):

- Add a shared secret so only Zoho can call your URL. In each object in `watch`, add:
  - `"token": "YOUR_SECRET_STRING"`  
  (e.g. a random 20–30 character string.)
- In your app’s `.env`, set:
  - **ZOHO_CRM_WEBHOOK_TOKEN** = the same `YOUR_SECRET_STRING`.

5. Send the request.

6. **Success:** You should get HTTP **200** and a JSON body with `"code": "SUCCESS"` and a message like “Successfully subscribed for actions-watch”.

7. **Common errors:**
   - **401:** Access token missing, wrong, or expired. Get a new token (Step 2).
   - **400 + scope error:** Notifications scope not in your token. Add scope (Step 1) and use a new refresh token, then get a new access token.
   - **400 MANDATORY_NOT_FOUND:** Check that each object in `watch` has `channel_id`, `events`, and `notify_url`.

---

## Step 5: Set channel expiry (optional)

By default, Zoho may set the watch to expire in about **1 hour**. You can set a longer expiry (max **1 week**).

In each object inside `"watch"`, add:

- **`channel_expiry`**: ISO date-time, e.g. `"2025-02-23T23:59:00+05:30"` (must be within 1 week from now).

Example for one channel:

```json
{
  "channel_id": "gharbar-contacts",
  "events": ["Contacts.edit"],
  "notify_url": "https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm",
  "return_affected_field_values": true,
  "channel_expiry": "2025-02-23T23:59:00+05:30"
}
```

After expiry, Zoho stops sending notifications. You’ll need to create a new watch (repeat Step 4 with a new access token) or use a scheduled job that re-registers the watch before it expires.

---

## Step 6: Test the webhook

1. **Contacts (KYC):**
   - In Zoho CRM, open a **Contact** that was created from Gharbar (e.g. after an order).
   - Change **KYC Status** to **Approve** or **Reject**.
   - Save.
   - On your site, the linked user’s profile and their **SUBMITTED** orders should update (e.g. KYC approved/rejected).

2. **Deals:**
   - In Zoho CRM, open a **Deal** linked to a Gharbar order.
   - Change **Stage** (e.g. to “Proposal” or “Closed Won”).
   - Save.
   - On your site, the linked order should update (e.g. KYC status, delivery status) according to your app’s Deal-stage rules.

If nothing changes on the site, check:

- App logs for errors when Zoho calls `https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm`.
- That the Contact/Deal is actually linked (same contact/deal that came from your app).
- That the access token used in Step 4 had the notifications scope and was valid.
- **KYC Status in CRM:** The app accepts both "Approve" and "Approved", and "Reject" and "Rejected". If your picklist uses different values, the webhook may not match.

**Manual sync when webhook can’t run (e.g. localhost):** After you approve/reject KYC in the Contact in CRM, you can pull that status into the app by calling:

- **POST** `/api/admin/kyc/sync-from-crm`  
- Body: `{ "userId": "THE_USER_UUID" }`  
- (You must be logged in as an admin.)  

This does the same update as the webhook (profile status + SUBMITTED orders) by reading the Contact’s KYC_Status from Zoho.

---

## Summary checklist

- [ ] Notifications scope added to Zoho client and new refresh token generated if needed.
- [ ] Access token obtained (e.g. from crm-token-test or Postman).
- [ ] One **POST** to `{api-domain}/crm/v5/actions/watch` with body containing both **Contacts.edit** and **Deals.edit**.
- [ ] `notify_url` = `https://YOUR_APP_DOMAIN/api/webhooks/zoho-crm` (real domain, not localhost).
- [ ] Optional: `token` set in watch body and **ZOHO_CRM_WEBHOOK_TOKEN** set in `.env`.
- [ ] Tested by editing a Contact (KYC Status) and a Deal (Stage) and checking the app.

After this, you can approve/reject KYC from the Contact in CRM and have Deal changes reflected in the app without using the admin panel for those steps.
