# LANDX Phase 3 — Live Supabase Setup, Migrations & Security Verification Guide

Because `.env.local` and live Supabase credentials are not present in the repository yet, follow these steps to connect LANDX to your Supabase project.

---

## 1. Create Supabase Project & Enable Extensions

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run the ordered migrations in `supabase/migrations/` from `0001` through `0013` in sequence:
   1. `supabase/migrations/0001_extensions_and_enums.sql`
   2. `supabase/migrations/0002_geographical_hierarchy_and_kurla_seed.sql`
   3. `supabase/migrations/0003_buildings_projects_and_listings.sql`
   4. `supabase/migrations/0004_data_sources_and_market_observations.sql`
   5. `supabase/migrations/0005_rls_security_policies.sql`
   6. `supabase/migrations/0006_auth_provisioning_and_role_requests.sql`
   7. `supabase/migrations/0007_marketplace_documents_enquiries_and_workspace.sql`
   8. `supabase/migrations/0008_seed_sources_and_kurla_reference_records.sql`
   9. `supabase/migrations/0009_phase3_rls_and_storage_policies.sql`
   10. `supabase/migrations/0010_mmr_urban_local_bodies.sql`
   11. `supabase/migrations/0011_rbi_city_hpi_review_queue.sql`
   12. `supabase/migrations/0012_guard_market_observation_source_units.sql`
   13. `supabase/migrations/0013_property_postal_code.sql`

For a project that already has migrations `0001`–`0010`, apply `0011` and then
`0012` and `0013`. If `0011` and `0012` were already applied, apply only
`0013`. Migration `0011` adds
two pending city-level RBI HPI review records (Mumbai and Thane, Q2 FY 2026–27),
a separate verified HPI view, and an admin-only review RPC. These values are
index points, not rupee-per-square-foot observations. Migration `0012` prevents
index and non-price sources from entering the ₹/sq ft table and requires source
evidence for new market observations. Migration `0013` adds an optional
six-digit PIN field for property search; PIN codes are postal areas and are not
treated as precise valuation zones.

The SQL Editor message **“Success. No rows returned”** is normal after a
migration or `INSERT` that has no `RETURNING` clause. It does not confirm that
the inserted rows are visible in the verified view. Check the HPI review table
directly:

```sql
SELECT geography_label, fiscal_year, quarter, index_value, verification_status
FROM public.housing_price_index_observations
ORDER BY geography_label;
```

The two RBI rows should say `pending`. They will not appear in
`v_verified_housing_price_index_observations` until an admin verifies the exact
city series in RBI DBIE and approves them in the admin HPI queue.

---

## 2. Configure Authentication Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://landx.mca26-azmeer-khan.workers.dev`
- **Additional Redirect URLs:**
  - `http://localhost:5173/login?confirmed=1`
  - `http://localhost:5173/reset-password`
  - `https://landx.mca26-azmeer-khan.workers.dev/login?confirmed=1`
  - `https://landx.mca26-azmeer-khan.workers.dev/reset-password`

If your production hostname changes, update these URLs to match it. LANDX sends
signup confirmations back to `/login?confirmed=1` and
password resets to `/reset-password`. If those redirects are not allow-listed,
confirmation and reset links may fail to return to the app. Keep email
confirmation enabled; the login screen can resend a signup confirmation.

In **Authentication → Sign In / Providers → Email**, make sure Email is enabled
and the confirmation setting matches the flow you want. If signup succeeds but
no message arrives, check Auth email logs and Spam first. Supabase's default
hosted sender is a test service; it may only deliver to project team addresses
and has a low send limit. For regular users, configure a custom SMTP provider in
**Authentication → SMTP Settings** before relying on signup or password recovery.
If Auth reports `email rate limit exceeded`, stop retries, wait for the limit to
reset, and check **Authentication → Users** before creating the account again;
deleting users does not clear the email sender's rate limit.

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

Register the admin email at `/register` with a unique, strong password and
confirm the email first. Use exactly the same email spelling in registration,
sign-in, and SQL. `gmail.com` and `gmil.com` are different domains. New users
start with `buyer_investor` and **cannot** promote themselves in the UI. After
confirmation, promote the account inside **Supabase SQL Editor**:

```sql
DO $$
DECLARE
  target_user_id uuid;
BEGIN
  SELECT id
  INTO target_user_id
  FROM auth.users
  WHERE lower(email) = lower('your-correct-admin-email@example.com')
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'No confirmed Auth user found for this exact email. Confirm the account and check the spelling/domain.';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user_id, 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO UPDATE SET revoked_at = NULL;
END $$;
```

If an `INSERT ... SELECT` role-grant query says **“Success. No rows returned”**,
it matched no `auth.users` row. Confirm signup from the mailbox, then use the
exact registered address. A SQL role grant does not confirm an email or change
the account password.

To inspect which spelling was actually registered (without exposing passwords),
run:

```sql
SELECT email, email_confirmed_at, created_at
FROM auth.users
WHERE lower(email) LIKE lower('your-email-name@%')
ORDER BY created_at DESC;
```

Do not use a password pasted into a chat or commit it to the repository. If a
password has been shared, reset it in Supabase Auth before signing in. The role
grant above uses only the registered email; it does not set or reveal a password.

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

For the source collection, approval rules, and what LANDX can calculate from the
available data, see [`MMR_DATA_OPERATIONS.md`](./MMR_DATA_OPERATIONS.md).
