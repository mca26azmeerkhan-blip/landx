# LANDX — Data Sources Research & Kurla Pilot Database Architecture

## 1. Real-World Data Sources Availability Matrix

| Source | Available Information | Coverage | API / Access Method | License & Restrictions | Update Cadence | Limitations |
|---|---|---|---|---|---|---|
| **Maharashtra IGR & e-ASR** | Annual Statement of Rates (Ready Reckoner) by zone & property class | Maharashtra statewide (incl. Kurla taluka zones) | Manual web portal (`igrmaharashtra.gov.in`); API Setu covers citizen L&L docs only | Closed/CAPTCHA-protected; automated scraping & bulk resale prohibited | Annual (April 1) | Reference circle rates lag clearing transaction prices; no bulk API |
| **MahaRERA** | Project reg. numbers (`P518...`), promoter specs, unit counts, QPR progress | Maharashtra statewide (Mumbai Suburban / Kurla) | Manual portal search (`maharera.mahaonline.gov.in`) | No official open bulk REST API; verify directly against authority certificates | Quarterly (QPR) + updates | Covers RERA-registered projects only; excludes old un-redeveloped societies |
| **RBI House Price Index (DBIE)** | Quarterly residential price index (`Base 2022-23 = 100`) from state IGR registries | 18 cities incl. Mumbai & Thane | Downloadable CSV/Excel tables at `data.rbi.org.in` | Public statistical publication with attribution | Quarterly (~1Q lag) | City-wide Mumbai composite only; no Kurla East/West or Commercial/Land split |
| **NHB RESIDEX** | Quarterly HPI at assessment prices, under-construction market prices, and city-level carpet-area price exports where published | 50-city RESIDEX series, including Mumbai and other MMR cities | Public dashboard tables and export controls (`residex.nhbonline.org.in`); no supported LANDX API connector | Public NHB statistical publication with attribution | Quarterly (`FY 2024-25` base) | City residential benchmarks only; not Kurla East/West, land-plot prices, or transaction-level records |
| **BMC / MCGM Civic GIS** | Ward reference PDFs (incl. **L Ward** governing Kurla), disaster maps | Greater Mumbai wards | Official PDF/map viewers (`dm.mcgm.gov.in`) & civic repositories (OpenCity) | Public municipal notices; verify official DP remarks directly with BMC | Periodic | Fragmented GIS portals; no single open GeoJSON API |
| **OpenStreetMap (OSM)** | Roads (LBS Marg, CST Rd, S.G. Barve Marg, Kirol Rd), rail stations, landmarks | Detailed Kurla East & West street geometry | Overpass API / BBBike extracts / GeoJSON | **ODbL**: requires visible OSM attribution & Share-Alike on derived databases | Continuous | Geometry & labels only — contains zero price, yield, or legal status data |
| **Licensed Providers (CRE Matrix / Zapkey / PropEquity)** | Normalized registered deeds, lease abstracts, commercial tenant stacks | MMR micro-markets | Paid enterprise API / SFTP CSV delivery | Strict commercial NDA & license restrictions | Daily–Monthly | Unavailable without paid commercial subscription |
| **Owner / Builder Submissions** | Asking prices, carpet area disclosures, project unit specs | Submitted Kurla & MMR properties | LANDX Portals (`supabase/migrations/0003..0005`) | Private ownership proof restricted to uploader & admins via RLS | Real-time upon approval | Asking/supply expectations only — isolated from transaction indices |

## 2. Database Migrations (`supabase/migrations/`)

- `0001_extensions_and_enums.sql`: PostGIS + pgcrypto + strict enums (`app_role`, `location_level`, `property_category`, `price_type`, `area_basis`, `area_unit`, `verification_status`, `confidence_level`, `listing_status`).
- `0002_geographical_hierarchy_and_kurla_seed.sql`: `geo_nodes` (self-referencing hierarchy + GiST spatial indexes), `geo_roads`, `geo_connectivity_pois`, and verified Kurla East/Kurla West/BMC L Ward seeds.
- `0003_buildings_projects_and_listings.sql`: `profiles`, `user_roles`, `projects_buildings`, `properties`, and privacy-isolated `property_private_details`.
- `0004_data_sources_and_market_observations.sql`: `price_sources`, `data_import_jobs`, `market_observations` with `chk_synthetic_type_consistency`, and `v_verified_locality_observations` view excluding `synthetic_demo` and unverified rows.
- `0005_rls_security_policies.sql`: Row-Level Security policies on every table using `SECURITY DEFINER` `auth_has_role()`.
- `0010_mmr_urban_local_bodies.sql`: Adds MMRDA-listed urban local body names and guards observation geography levels.
- `0011_rbi_city_hpi_review_queue.sql`: Stores RBI city HPI in its own index-point table and review queue, separate from INR/sq ft market observations. The initial Mumbai and Thane Q2 FY 2026-27 rows are pending review because the quarter is provisional and the exact city series should be confirmed in RBI DBIE before approval.

RBI HPI covers Mumbai and Thane at city level. NHB also publishes city-level residential benchmarks, with its own base year and methodology. Neither source provides Kurla East/West or all 19 MMR local-body sale and plot prices. Do not copy HPI index points into `market_observations.price_per_sqft_inr`; the measurements have different units and geographic coverage.

Builder projects now enter `projects_buildings` as private, pending records through the Builder Portal. Apply migrations `0014` and `0015` before using project review/submission in production. Admin evidence review is required before public discovery; project registration does not create a price observation.
