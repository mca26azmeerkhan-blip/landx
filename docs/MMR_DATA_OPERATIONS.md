# LANDX MMR Data Operations

## What appears in the app

The MMR directory is a list of 19 urban local bodies; listing a place there is
not evidence that LANDX has prices for it. The current Kurla neighbourhood
profiles are the pilot. Other MMR areas can be staged through the admin import
form once their geography rows exist in Supabase.

The Map Explorer now opens on those 19 MMR directory entries using approximate
public town-centre references. It does not draw municipal boundaries or claim
market-data coverage. The Kurla Pilot switch opens the more detailed public-place
view. Each MMR map feature links to its coordinate reference, and OpenStreetMap
attribution remains visible with the basemap.

Synthetic showcase values are a separate frontend dataset. They are opt-in,
labelled as demo, and never enter the verified observation view. The map's demo
listing pins are also hidden until demo listings are explicitly turned on.

## Data that can be collected

| Data | Source | Coverage and cadence | How LANDX uses it |
| --- | --- | --- | --- |
| Ready Reckoner reference rates | Maharashtra IGR e-ASR | Zone / property-class tables; annual revision | `government_reference` only; not treated as a cleared transaction price |
| Registered sale or lease observations | A licensed transaction/lease feed, or a source-backed eligible submission | Micro-market coverage depends on the actual source; no free daily official locality feed is configured | Separate transaction or rental series after review |
| Owner / builder asking and rent observations | LANDX authenticated submissions | Arrives when users submit it | Asking and rental series only; not blended into transaction rates |
| RBI / NHB house-price indices | RBI DBIE / NHB RESIDEX | City or published micro-zone index, quarterly | Separate HPI queue in index points; never entered as ₹/sq ft |
| Streets, public places, and basemap | OpenStreetMap / OpenFreeMap and cited civic references | Geographic reference only | Map display; never used as market-price evidence |

There is no configured public daily API that supplies verified sale prices for
every MMR locality. A new data row should only be added when the underlying
source reports it. LANDX must not fill the gap with a guessed price or treat an
index point as a rupee rate.

## Daily or next-day operator workflow

1. Gather source documents or licensed-feed rows for a named MMR geography.
   Keep the source date, locality, category, area basis, units, and source
   reference together. If using an aggregate, record the true sample count.
2. Sign in as an admin and open **Admin Dashboard → Admin CSV Observation
   Importer** (or the manual source-backed form). Use one `source_code` per CSV.
   Include a report/table name, deed/reference ID, or source URL in `notes`.
3. Validate and stage. New market observations must have a date that is not in
   the future, a registered geo slug and matching location level, a positive
   ₹/sq ft value or monthly rent, a source that supports that price type, and
   source evidence.
4. Inspect each pending row and its evidence. Approve only rows whose source,
   geography, units, date, category, area basis, and sample count check out.
   Rejected or pending rows never appear in public verified views.
5. Confirm the row appears in the matching dashboard or locality series. If it
   does not, check its geo slug and price type, the verification status, source
   mapping, and whether Supabase migration `0012` has been applied.

CSV shape:

```csv
observation_date,geo_slug,location_level,property_category,price_type,area_basis,source_code,price_per_sqft_inr,monthly_rent_per_sqft_inr,sample_count,confidence,notes
```

Examples of allowed source / type pairings:

- `IGR_EASR` → `government_reference`
- `LICENSED_PROVIDERS` → `transaction`, `asking`, or `rental`
- `OWNER_BUILDER_PORTAL` → `asking` or `rental`

`RBI_HPI` and `NHB_RESIDEX` values go through the separate HPI review queue.
They are index points, not prices per square foot. Project registries, map
sources, and civic GIS references also cannot be used as direct price sources.

## How current calculations work

For live series, LANDX reads only non-synthetic rows whose status is `verified`.
For each observation date, it computes a sample-count-weighted arithmetic mean
of the matching rates, then reports the percentage change between the first and
last available points in the selected time window. It does not fill missing
periods. Gross yield is calculated only when rent and capital observations
match on locality, category, and data mode:

```text
gross yield (%) = monthly rent per sq ft × 12 ÷ capital rate per sq ft × 100
```

This is an observed historical summary, not a forecast. With zero verified
rows, no defensible current market rate or future price estimate exists. The
current app does not run a validated forecasting model. RBI city HPI may show a
city-level direction after its migration is applied and an admin verifies the
pending source rows; it cannot provide a Kurla or all-MMR per-square-foot price.

## Keeping demo values out

- Never import `synthetic_demo` rows into Supabase.
- Do not approve a row just because its number looks plausible.
- Do not copy demo listings, demo chart points, or RBI/NHB index values into
  `market_observations`.
- Keep any demo preview explicitly marked and opt-in. A demo chart is not a
  substitute for verified market coverage.
