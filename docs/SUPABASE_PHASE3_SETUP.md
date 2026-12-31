# LANDX Phase 3 — Live Supabase Setup, Migrations & Security Verification Guide

Because `.env.local` and live Supabase credentials are not present in the repository yet, follow these steps to connect LANDX to your Supabase project.

---

## 1. Create Supabase Project & Enable Extensions

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run the ordered migrations in `supabase/migrations/` from `0001` through `0009` in sequence:
   1. `supabase/migrations/0001_extensions_and_enums.sql`
   2. `supabase/migrations/0002_geographical_hierarchy_and_kurla_seed.sql`
   3. `supabase/migrations/0003_buildings_projects_and_listings.sql`
   4. `supabase/migrations/0004_data_sources_and_market_observations.sql`
   5. `supabase/migrations/0005_rls_security_policies.sql`
   6. `supabase/migrations/0006_auth_provisioning_and_role_requests.sql`
   7. `supabase/migrations/0007_marketplace_documents_enquiries_and_workspace.sql`
   8. `supabase/migrations/0008_seed_sources_and_kurla_reference_records.sql`
   9. `supabase/migrations/0009_phase3_rls_and_storage_policies.sql`

For a project that already has migrations `0001`–`0010`, apply only
`supabase/migrations/0011_rbi_city_hpi_review_queue.sql`. It adds two pending
city-level RBI HPI review records (Mumbai and Thane, Q2 FY 2026–27), a separate
verified HPI view, and an admin-only review RPC. These values are index points,
not rupee-per-square-foot observations. Confirm the primary RBI DBIE series
before approving them; the rows are intentionally staged as pending.

---

## 2. Configure Authentication Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `http://localhost:5173` (or your production domain)
- **Additional Redirect URLs:**
  - `http://localhost:5173/login`
  - `http://localhost:5173/reset-password`

---

## 3. Configure Frontend Environment Variables

Copy `.env.example` to `.env.local` and fill in your **public** Supabase keys (NEVER place `service_role` or database passwords in `.env.local`):

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-PUBLIC-ANON-OR-PUBLISHABLE-KEY
```

*(Either `VITE_SUPABASE_ANON_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY` is accepted.)*

---

## 4. Provision Your First Admin User (Server-Side Only)

New users register with `buyer_investor` only and **cannot** promote themselves in the UI. After registering your admin email via `/register`, promote that account inside **Supabase SQL Editor**:

```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id, role) DO UPDATE SET revoked_at = NULL;
```

---

## 5. Run Live Connection & RLS Security Verification

1. Start the app (`npm run dev`) and click **Test Live Supabase Connection** on `/settings`.
2. Run the automated live RLS probe. Without account credentials it checks public schema access and anonymous isolation only:
   ```bash
   node scripts/verify-supabase-rls.mjs
   ```
   For authenticated checks, provide two existing dedicated test accounts through the process environment. The script attempts User A admin-role self-escalation and creates then removes one temporary User B watchlist row while checking cross-user read/write isolation. It does not create auth users.

   ```bash
   TEST_USER_A_EMAIL="buyer@example.com" TEST_USER_A_PASSWORD="your-password" node scripts/verify-supabase-rls.mjs
   ```
   To run the cross-user checks too, add `TEST_USER_B_EMAIL` and `TEST_USER_B_PASSWORD`. Use dedicated test accounts, not production admin accounts. Keep passwords in your local shell environment and do not send them in chat.
