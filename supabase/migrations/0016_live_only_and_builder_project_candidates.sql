-- LANDX Migration 0016: keep public feeds live-only and stage sourced project
-- candidates for explicit admin review. Website project pages do not imply
-- unit availability, asking prices, or market observations.

BEGIN;

ALTER TABLE public.projects_buildings
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS source_checked_at timestamptz;

WITH locality_seed(parent_slug, slug, name) AS (
  VALUES
    ('mumbai', 'chembur', 'Chembur'),
    ('mumbai', 'bandra-west', 'Bandra West'),
    ('mumbai', 'andheri-west', 'Andheri West'),
    ('mumbai', 'powai', 'Powai'),
    ('mumbai', 'andheri-east', 'Andheri East'),
    ('mumbai', 'jogeshwari-east', 'Jogeshwari East'),
    ('mumbai', 'oshiwara', 'Oshiwara'),
    ('thane', 'thane-west', 'Thane West'),
    ('kalyan-dombivli', 'kalyan-west', 'Kalyan West'),
    ('navi-mumbai', 'vashi', 'Vashi')
)
INSERT INTO public.geo_nodes (
  parent_id, slug, name, level, source_attribution, overview, metadata
)
SELECT
  parent.id,
  locality.slug,
  locality.name,
  'locality'::public.location_level,
  'Official developer project pages; locality label transcribed for project discovery',
  'Project locality reference only. Boundaries, coordinates, and market coverage have not been verified.',
  jsonb_build_object('coordinate_status', 'not supplied', 'boundary_status', 'not verified')
FROM locality_seed AS locality
JOIN public.geo_nodes AS parent ON parent.slug = locality.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- Purge synthetic rows created by earlier showcase versions. This leaves all
-- genuine observations, submissions, and admin-reviewed listings untouched.
DELETE FROM public.market_observations
WHERE is_synthetic_demo = true OR price_type = 'synthetic_demo';

DELETE FROM public.properties
WHERE is_synthetic_demo = true;

-- This earlier seed was an explicitly unverified conceptual redevelopment
-- cluster, not a registered project candidate with an attributable source.
DELETE FROM public.projects_buildings
WHERE slug = 'nehru-nagar-redevelopment-cluster'
  AND verification_status <> 'verified';

WITH project_seed(
  geo_slug, slug, name, developer_name, rera_registration_no, source_url
) AS (
  VALUES
    ('kurla-east', 'serene-shelter-kurla-east', 'Serene Shelter', 'Mass Group', 'P51800009965', 'https://massdeveloper.in/kurla-east-real-estate-guide/'),
    ('kurla-west', 'mass-u-foria-kurla-west', 'Mass U Foria', 'Mass Group', 'P51800012393', 'https://massdeveloper.in/kurla/'),
    ('chembur', 'mass-metropolis-chembur', 'Mass Metropolis', 'Mass Group', 'P51800012210', 'https://massdeveloper.in/about/'),
    ('bandra-west', 'mass-mondeal-bandra-west', 'Mass Mondeal', 'Mass Group', 'P51800030090', 'https://massdeveloper.in/bandra/'),
    ('andheri-west', 'mass-ionics-andheri-west', 'Mass Ionics', 'Mass Group', 'P51800027417', 'https://massdeveloper.in/andheri/'),
    ('powai', 'mass-eminence-powai', 'Mass Eminence', 'Mass Group', NULL, 'https://massdeveloper.in/powai/'),
    ('andheri-east', 'mass-marquise-andheri-east', 'Mass Marquise', 'Mass Group', NULL, 'https://massdeveloper.in/mass-marquise-andheri-east/'),
    ('jogeshwari-east', 'mass-aurelia-jogeshwari-east', 'Mass Aurelia', 'Mass Group', NULL, 'https://massdeveloper.in/jogeshwari-east/'),
    ('oshiwara', 'mass-zainab-sky-oshiwara', 'Mass Zainab Sky', 'Mass Group', 'PR1180002601642', 'https://massdeveloper.in/mass-zainab-sky-oshiwara-jogeshwari-west/'),
    ('chembur', 'hiranandani-maitri-park-chembur', 'Hiranandani Maitri Park', 'House of Hiranandani', 'PR1180002600200', 'https://www.houseofhiranandani.com/residential-projects/mumbai/hiranandani-maitri-park'),
    ('kalyan-west', 'hiranandani-woodspring-kalyan-west', 'Hiranandani Woodspring', 'House of Hiranandani', 'P51700050785', 'https://www.houseofhiranandani.com/residential-projects/kalyan/woodspring'),
    ('thane-west', 'hiranandani-westgate-thane-west', 'Hiranandani Westgate', 'House of Hiranandani', NULL, 'https://www.houseofhiranandani.com/residential-projects/thane/westgate'),
    ('thane-west', 'hiranandani-belicia-thane-west', 'Hiranandani Belicia', 'House of Hiranandani', NULL, 'https://www.houseofhiranandani.com/residential-projects/thane/belicia'),
    ('vashi', 'godrej-bayview-vashi', 'Godrej Bayview', 'Godrej Properties', 'P51700031726, P51700079255', 'https://www.godrejproperties.com/mumbai/residential/godrej-bayview'),
    ('thane-west', 'godrej-ascend-thane-west', 'Godrej Ascend', 'Godrej Properties', 'P51700034608, P51700046541, P51700049514, P51700053668', 'https://www.godrejproperties.com/mumbai/residential/godrej-ascend')
)
INSERT INTO public.projects_buildings (
  geo_node_id,
  slug,
  name,
  developer_name,
  property_category,
  rera_registration_no,
  source_url,
  source_checked_at,
  verification_status,
  verification_evidence_note,
  specs,
  is_public_landmark
)
SELECT
  geography.id,
  candidate.slug,
  candidate.name,
  candidate.developer_name,
  'Residential'::public.property_category,
  candidate.rera_registration_no,
  candidate.source_url,
  now(),
  'pending'::public.verification_status,
  'Imported as a candidate from an official developer website. Admin review is required. No available units, asking price, or transaction value is asserted.',
  jsonb_build_object(
    'intake_type', 'official_developer_website_candidate',
    'source_url', candidate.source_url,
    'source_checked_at', now(),
    'marketplace_listing_created', false,
    'market_price_observation_created', false
  ),
  false
FROM project_seed AS candidate
JOIN public.geo_nodes AS geography ON geography.slug = candidate.geo_slug
ON CONFLICT (slug) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_projects_source_checked_at
  ON public.projects_buildings(source_checked_at DESC)
  WHERE source_url IS NOT NULL;

COMMIT;
