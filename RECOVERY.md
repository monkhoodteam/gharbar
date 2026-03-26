# Get Everything Working Again

If the app was working a day ago and now **products don’t load**, **auth fails**, or **Zoho/checkout doesn’t sync**, the code is still there. The usual cause is **missing or wrong environment variables** (e.g. after a revert, new clone, or different machine).

## 1. Check `.env.local`

The file must be in the **project root** (same folder as `package.json`). It is **not** committed to git, so it can be missing after a fresh clone or revert.

- If you don’t have `.env.local`, copy `.env.example` and rename to `.env.local`.
- Open `.env.local` and fill in every value you use (see below).

## 2. Required variables (minimum to run the app)

| Variable | Where to get it |
|----------|------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project → **Settings** → **API** → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page → **Project API keys** → `anon` **public** |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → `service_role` (keep secret) |

Without these, products won’t load and auth won’t work.

## 3. Required for Zoho (CRM + Books, order-to-billing)

| Variable | Notes |
|----------|--------|
| `ZOHO_CLIENT_ID` | Zoho API Console (Books/CRM client) |
| `ZOHO_CLIENT_SECRET` | Same client |
| `ZOHO_REDIRECT_URI` | `http://localhost:3000/api/admin/zoho/callback` for local dev |
| `ZOHO_DATACENTER` | `com` or `in` |
| `ZOHO_CRM_CLIENT_ID` | CRM OAuth client |
| `ZOHO_CRM_CLIENT_SECRET` | CRM OAuth client |
| `ZOHO_CRM_REFRESH_TOKEN` | From OAuth flow (Admin → Zoho → connect and get token) |

If these are missing, checkout still creates orders in Supabase, but Zoho (Deals, Invoices, etc.) won’t run.

## 4. Restart the dev server

After **any** change to `.env.local`:

1. Stop the server (Ctrl+C).
2. Run `npm run dev` again.

Env vars are read only at startup.

## 5. Quick checklist

- [ ] `.env.local` exists in project root
- [ ] `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set and correct
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set (for checkout/admin)
- [ ] Zoho vars are set if you use CRM/Books
- [ ] Dev server was restarted after editing `.env.local`
- [ ] Supabase project is running and has a `products` table (and any tables your app needs)

If you have a backup of `.env.local` from when everything worked, restore that file and restart the dev server; that usually fixes “nothing is working” after a revert or new clone.
