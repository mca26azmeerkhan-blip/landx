# LANDX UI/UX and Live Data Audit

**Audit date:** 2027-01-01
**Scope:** repository and supplied screenshots/reference brief
**Evidence level:** repository and supplied screenshots reviewed. The public deployment, Supabase project, and phone browser were not available from this workspace, so no live-browser interaction or database verification is claimed.

## Executive summary

LANDX already has a strong foundation for a trustworthy MMR property product: the map route defaults to an MMR view, published listings are queried from Supabase, market series exclude synthetic observations, locality profiles exist, and database review RPCs enforce the admin role. The supplied design references point toward a map-first experience with fast locality discovery and compact analytical panels. The existing dark interface is close to that direction, but the current teal identity should remain consistent rather than copying the unrelated US-market numbers, currency, and locations shown in the references.

This working copy now distinguishes live query failures from empty data, keeps the live marketplace free of fallback demo cards, blocks offline admin review, and adds an evidence-backed admin project review queue. A new migration tightens public RLS so only verified, non-synthetic published listings and verified projects are publicly readable. The broader product gaps remain: the market comparison still covers Kurla only, market observations do not have a postal-code dimension, and the migration must be applied in Supabase before the live database has these policy changes.

No market data was bulk-approved or changed during this audit. Approval is a human data-quality decision that must be based on the row’s source evidence. Supabase email delivery rate limits are an Auth/SMTP configuration issue; they do not justify approving unverified market rows.

## Scores

Scores reflect the code and supplied screenshots, not a live browser test.

| Area | Score | Reason |
|---|---:|---|
| Visual design | 7/10 | Consistent dark panels, clear badges, and good data-state language. The map/analytics experience does not yet have one dominant, map-first overview layout. |
| User experience | 6/10 | Core routes and filters exist, but query failures can look like empty results and several journeys have weak recovery paths. |
| Navigation | 7/10 | Main product routes are present. The Kurla overview and MMR-wide discovery are separate, and some in-page actions need stronger destinations. |
| Locality intelligence | 6/10 | MMR map and locality pages are present; market comparison is still hard-coded to Kurla East/West and observations lack PIN-level geography. |
| Marketplace | 6/10 | Published listing filters and map markers are backed by live rows; failure, empty, and loading states need to be distinguished. |
| Data presentation | 7/10 | Verified/non-synthetic labels and source controls are a good base. Incomplete admin reads and mixed static geography versus live market coverage need clearer status. |
| Mobile responsiveness | 6/10 | Layouts use responsive grids, but phone interaction and the live recovery flow were not browser-tested. |
| Accessibility | 6/10 | Many controls have labels and focus styles. Map marker controls and several icon-only admin actions require a full keyboard/screen-reader pass. |
| Overall product readiness | 6/10 | Strong foundations, but live operational states, postcode-level coverage, and a real deployment/browser pass are still needed. |

## Page and journey audit

All findings below are **code-reviewed, not browser-tested**.

| Route / journey | Current implementation | Finding / issue |
|---|---|---|
| `/` Market Dashboard | MMR map entry, verified observation counts, MMR directory, RBI panel, latest observations | The map is now prominent in the working copy. Supabase failures are reported separately from a genuine no-approved-record state. |
| `/market-overview` | Kurla East/West live observation comparison, property/price/metric/time filters, hierarchy search, project directory | Comparison rows remain limited to approved observation coverage. MMR geography is visible before price coverage exists. |
| `/localities` and `/localities/:slug` | Locality directory/profile, listing and observation sections | Live records can be empty without a contextual explanation; PIN-level market series are not supported by the current observation schema. |
| `/map` | MapLibre with fallback, MMR/locality/project/listing markers, search, sale/rent/category/layer filters, feature detail | MMR overview exists in local source, unlike the supplied Kurla-only deployment screenshot. Deployment may be stale. Search can find listing PIN codes, but no PIN boundary/rate data is represented. |
| `/marketplace` | Live published listing query, filters, compare link, cards | Loading, failure/retry, and empty states are now separate; no demo cards are substituted into the live marketplace. Public query requires verified, non-synthetic published records. |
| `/properties/:id` | Listing detail route | Need live fetch/error-state browser verification and ensure exact owner address remains private. |
| `/calculator` and `/intelligence` | Investment calculator and intelligence pages | Audit calculations, assumptions, costs, and educational disclaimers in a dedicated functional pass; no calculations were re-run here. |
| `/compare`, `/watchlist`, `/investor`, `/enquiries` | Protected investor tools | Some “Browse/Open” controls appear to lack navigation handlers in source review; confirm each and wire to the intended route. |
| `/login`, `/register`, `/reset-password` | Supabase Auth flows | Password reset uses an explicit redirect origin helper. Supabase email quota errors must be resolved by waiting/configuring SMTP; client code cannot clear the project quota. The phone flow was not browser-tested. |
| `/owner`, `/builder` | Auth/role-gated listing workflows | Verify all uploads, draft, and submit actions on a live session; do not display a local preview as a persisted listing. |
| `/settings` | Account/profile and role requests | Verify reset, profile save, and request status with a confirmed live user. |
| `/admin` | Observation, HPI, role-request, listing, and project review queues | Queue failures are shown with retry; offline admin review is blocked. Project verification requires an evidence URL and review note. Apply migration `0014` in Supabase before this project workflow and its RLS rules are live. |
| `*` Not Found | Fallback page | “Return to Market Dashboard” should be a working link, not an inert button. |

## Interactive inventory (source review)

| Page | Control group | Intended behaviour | Code-review status | Priority |
|---|---|---|---|---|
| Market overview | category, price type, chart metric, time range | Recompute the selected verified series | Wired to series builder; empty data is represented | Medium |
| Market overview | hierarchy search | Narrow Kurla hierarchy rows | Wired, but search scope is only Kurla | High |
| Map | MMR/Kurla East/Kurla West switches | Change map geographic scope | Wired; map route starts in MMR in local source | High |
| Map | query, intent, category, layer | Filter visible map markers | Wired; PIN text only matches records with a saved listing postal code | High |
| Map | marker and feature list | Select feature and center map | Wired in source; touch/keyboard behaviour needs live test | Medium |
| Marketplace | search, intent, category, region, verified-only, reset | Filter published live listings | Loading, empty, failure, and retry states are implemented in this working copy | High |
| Marketplace | compare | Open comparison route | Linked | Low |
| Admin | CSV import/manual evidence form | Stage source-backed rows for review | Validation and Supabase persistence exist | High |
| Admin | approve/reject observation | Invoke server-side review RPC | Queue errors are surfaced in this working copy; approval remains guarded by the server RPC | Critical |
| Admin | approve/reject listing and seller role | Invoke review RPCs and reload queues | Queue failures are shown with retry; public RLS hardening requires migration `0014` | High |
| Admin | verify projects/new developments | Record evidence source and review note, then invoke admin RPC | Project queue and evidence-backed RPC are added in this working copy; migration `0014` must be applied | High |
| Login | sign in/resend/reset | Authenticate and handle Supabase error codes | Source handlers exist; quota and redirect depend on Supabase config | High |
| Investor/watchlist/enquiries/compare | open/browse actions | Navigate to the relevant product area | Several buttons have no handler or link in source review | Medium |
| Not Found | return to dashboard | Navigate to `/` | Appears inert in source review | Low |

## Prioritised issue register

| ID | Page | Severity | Evidence | Recommendation | Evidence level |
|---|---|---|---|---|---|
| DATA-01 | Admin / observations | Critical | Original loader ignored errors from pending observations, import jobs, geo nodes, and price sources. | **Fixed in working copy:** preserve prior data and report admin queue errors; never show a failed queue as empty. | Code-reviewed |
| DATA-02 | Marketplace | High | Original live fetch did not expose failed queries as an error. | **Fixed in working copy:** separate loading, empty, failed, and retry states; no demo fallback in the live marketplace. | Code-reviewed |
| DATA-03 | Market overview | High | Two comparison rows and hierarchy search are built from Kurla-only constants. | Add MMR locality selection backed by real observations; show “no approved data” per locality instead of fabricated rates. | Code-reviewed |
| DATA-04 | Geography / observations | High | Listing rows have `postal_code`; `market_observations` are grouped by `geo_slug` and have no postcode. | Add a governed PIN reference/assignment model and exact observation geography only after sourced boundary and record coverage exist. | Code-reviewed |
| DATA-05 | Admin access | High | Original `ProtectedRoute` rendered admin children offline; observation review could make local data look approved. | **Fixed in working copy:** require configured Supabase and a server-provisioned admin role; local approval is disabled. | Code-reviewed |
| DATA-06 | Public projects/listings | High | Original project RLS allowed all project rows; public listings did not require verified/non-synthetic status. | **Fixed in migration `0014`:** public reads require verified projects or verified, non-synthetic published listings; project decisions write an audit row. Apply migration before production behavior changes. | Code and migration reviewed |
| MAP-01 | Map | High | Supplied deployment screenshot shows Kurla pilot. Local `/map` source defaults to MMR and includes MMR reference + live layers. | Verify/redeploy the current local build; retain MMR as default and label town-centre points as references. | Screenshot + code review; deployment untested |
| UX-01 | Market dashboard | Medium | Map used to be separate from the first dashboard view. | **Fixed in working copy:** make MMR map discovery prominent and keep metrics tied to live approved records. | Code-reviewed |
| UX-02 | Investor tools / Not Found | Medium | Several “Open/Browse” controls have no obvious route binding in source. | Replace inert controls with links or implement the promised action; show explicit unavailable state if blocked. | Code-reviewed |
| AUTH-01 | Password recovery | High | User screenshots show Supabase “email rate exceeded”; the phone link previously resolved to localhost. | **Code fix in working copy:** recovery redirects use the public app origin and rate-limit errors advise the user to stop retrying. Supabase still must clear the quota or use custom SMTP; deploy and allowlist the URL for mobile recovery to work. | User screenshot + code review |
| A11Y-01 | Map/admin | Medium | Many controls have labels, but map pins and icon-only queue actions need keyboard name/focus checks. | Run browser-based keyboard, touch-target, contrast, and screen-reader checks on phone and desktop. | Code-reviewed; browser test outstanding |

## Data and trust rules

- Public market observations must be both admin-approved and non-synthetic.
- Published property listings must come from the live database query and retain approximate map masking.
- PIN matching can help find a listing, but it must not imply a PIN-wide average or rate without verified postcode-specific observations.
- Admin approvals remain individual review decisions. The email sender limit is not a reason to bypass evidence, RLS, or the server-side review RPC.
- When live Supabase is unreachable, show a connection/query error and retry action; do not silently show zero or convert local data into verified data.

## Unverified items

- No production browser session was available; deployment freshness, login, password reset, real database rows, email delivery, mobile layout, map tile loading, and every click/tap remain unverified.
- The supplied screenshots include a Kurla-only deployed map. Local source currently has an MMR-wide default, so the mismatch should be treated as a deployment/version issue until checked against the live build.
- No market rows were read or approved from the connected Supabase project in this workspace.
