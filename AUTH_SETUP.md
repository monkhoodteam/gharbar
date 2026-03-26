# Authentication Setup Guide

Follow these steps to enable auth in your Supabase project.

---

## Step 1: Enable Email Auth in Supabase

1. Open your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Go to **Authentication** → **Providers** (left sidebar)
4. Find **Email** and ensure it is **enabled**
5. (Optional) Disable "Confirm email" if you want instant signup without verification
   - For production, keep email confirmation ON

---

## Step 2: Configure Auth URLs (if needed)

1. Go to **Authentication** → **URL Configuration**
2. Set **Site URL** to `http://localhost:3000` (for development)
3. Add **Redirect URLs**: `http://localhost:3000/**`
   - This allows redirects after login/signup

---

## Step 3: Test Auth

1. Run `npm run dev` and open http://localhost:3000
2. Click **Sign up** in the navbar
3. Enter email and password (min 6 chars)
4. If email confirmation is ON: check your email for the confirmation link
5. If email confirmation is OFF: you should be signed in and redirected to cart
6. Click **Logout** to sign out
7. Click **Login** and sign in again

---

## Step 4: Checkout Protection

- When you click **Proceed to Checkout** in the cart without being logged in, you'll be redirected to `/login?redirect=/cart`
- After logging in, you'll be sent back to the cart

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Invalid login credentials" | Check email/password. Ensure user exists (sign up first). |
| Email not received | Check spam. Or disable "Confirm email" in Auth → Providers for testing. |
| Redirect not working | Add `http://localhost:3000/**` to Redirect URLs in Supabase. |
