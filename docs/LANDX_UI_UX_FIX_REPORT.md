# LANDX UI/UX and Live Access Fix Report

**Date:** 2027-01-01
**Scope:** local repository changes based on the supplied screens, product brief, and Supabase/Auth screenshots. No connected production deployment or database session was available.

## What changed

- Brought the MMR MapLibre explorer into the Market Dashboard so Mumbai, Navi Mumbai, and wider MMR discovery is a first-class starting point. The map remains searchable and distinguishes approximate civic/place references from real published listings and verified projects.
- Made dashboard data states distinguish a Supabase failure from a valid empty approved-data result. Query failures now preserve existing observations and expose a retry path.
- Changed the live Property Marketplace to show only live Supabase rows. It no longer fills an unavailable live query with demo listings; loading, empty, and failed states are distinct.
- Made the admin route unavailable unless Supabase is configured and the signed-in account has the server-provisioned admin role. Offline/local session review cannot mark records verified.
- Made admin observation, role, and listing queue load errors visible instead of presenting them as empty queues.
- Added an admin project review queue. An admin must record an evidence URL and a fresh review note to approve a project; decisions go through a role-checked RPC and are written to `audit_logs`.
- Added migration `0014_public_approval_gates_and_project_review.sql`. Public project reads now require `verified`; public listing reads require `published`, `verified`, and non-synthetic; public listing images inherit the same gate.
- Updated Auth email redirects to use the configured public application origin instead of sending mobile users back to `localhost`. The UI gives a dedicated explanation for Supabase email rate-limit errors.
- Updated the Supabase setup guide with the new migration and recovery-email limit steps.

## What remains open

- **Production is not changed yet.** Build/deploy the updated frontend and apply migration `0014` in Supabase. The local repository has no production credentials/session, so neither action was performed here.
- **Password reset is still blocked by Supabase’s sender quota.** The app cannot clear the provider-side limit. Stop retrying and either wait for the quota to refill or configure custom SMTP, then send one reset email from the public LANDX site.
- **Fast local recovery option:** `scripts/reset-own-admin-password.mjs` uses the Supabase Auth Admin API from an interactive local terminal. It verifies that the target account is confirmed and has an active admin role before changing its password, asks for the secret key and new password with hidden terminal input, and does not save or print either secret. This bypasses the email sender limit; the service-role/secret key must never go in browser code or be shared in chat.
- **Confirm the exact Auth user and role.** Supplied screenshots show a confirmed address ending in `7400`, while the sign-in form shows an address ending in `7200`. The screenshots also showed `buyer_investor` as the active role at that time. After reset and sign-in, check `auth.users` for the exact registered email and `public.user_roles` for an unrevoked `admin` role. A role grant does not fix a password, and a confirmed account is not automatically an admin.
- **PIN-level market rates are not ready.** Listings can be searched by their submitted postal code, but verified market observations currently have locality geography rather than PIN geography. Do not present an average price or land rate for a PIN until the observation schema has a sourced PIN dimension and enough approved records. PIN postal coverage should not be shown as a municipal boundary.
- **Comparison analytics remain Kurla East/West only.** Expand them from live observations across MMR as coverage arrives; do not manufacture rates for uncovered locations.
- **Deployment screenshot mismatch remains unverified.** The local `/map` route defaults to MMR, while the supplied deployment screen shows the Kurla pilot. Deploying and checking the public build is still required.
- The visual reference screenshots contain US addresses, USD prices, and illustrative counts. LANDX should adopt the map-first composition and compact analytical panels, while keeping all place labels and market values India-specific and source-backed.

## Login recovery steps

1. In Supabase **Authentication → Users**, confirm the exact email that exists and whether it is confirmed. Do not create another account or delete the existing one to try to reset the email quota.
2. Stop requesting recovery messages while Supabase says `email rate exceeded`. Wait for the limit to reset, or configure a custom SMTP provider in **Authentication → SMTP Settings**.
3. Set the deployed `VITE_APP_URL` to the public LANDX origin and allowlist that origin plus `/reset-password` in **Authentication → URL Configuration**. Deploy the frontend change so phone email links no longer target a computer’s localhost.
4. Request one reset email for the exact existing account, set the password, then sign in with that same email.
5. Confirm an unrevoked `admin` role exists for that Auth user. If the admin role is absent, grant it in Supabase SQL Editor using the confirmed Auth user's exact email. Sign out and back in once to refresh the session role.

Supabase’s hosted test sender is limited and project-wide; client code cannot lift that quota. See [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) and [custom SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp).

## Verification

Automated repository checks were run after the edits:

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run test -- --reporter=dot` — passed (6 files, 64 tests).
- `npm run build` — passed. Vite reports the existing MapLibre and main app chunks exceed 500 kB; consider route/vendor code splitting as a performance follow-up.
- `git diff --check` — passed.

No live Supabase queries, approval actions, phone-browser checks, or production deployment were performed.
