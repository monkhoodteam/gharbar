# Gharbar

**Basics, Beyond the Bar.** A furniture and appliance rental website for Indian college students.

## Tech Stack

- Next.js 14 (App Router)
- React 18
- Tailwind CSS
- TypeScript

## Getting Started

1. Install dependencies:
   ```
   npm install
   ```

2. **Set up Supabase** (required for products, auth, cart):
   - Copy `.env.example` to `.env.local`
   - In [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Settings** → **API**, copy:
     - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
     - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Paste them into `.env.local` and save

3. Run the development server:
   ```
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Pages

- **Home** – Hero, Why Gharbar, Product Categories, How It Works, Mission
- **Products** – Furniture & Appliances with category filter, Add to Rent
- **How It Works** – Step-by-step rental process
- **Why Gharbar** – Value propositions
- **Contact** – Contact form

## Product Data

Dummy products are in `src/data/products.json`. Utility-focused items only—no luxury.
