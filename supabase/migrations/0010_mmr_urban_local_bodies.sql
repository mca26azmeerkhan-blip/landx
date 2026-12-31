-- LANDX Migration 0010: MMRDA-listed urban local body coverage.
-- Adds geography names only. It does not add market observations or coordinates.
-- Source: https://www.mmrda.maharashtra.gov.in/en/about-us/about-mmr

DO $$
DECLARE
  mmr_parent_id uuid;
BEGIN
  SELECT id INTO mmr_parent_id
  FROM public.geo_nodes
  WHERE slug = 'mmr';

  IF mmr_parent_id IS NULL THEN
    RAISE EXCEPTION 'MMR root geo_node is missing; apply migrations 0001–0009 first.';
  END IF;

  INSERT INTO public.geo_nodes (
    parent_id,
    slug,
    name,
    level,
    source_attribution,
    overview,
    metadata
  )
  VALUES
    (mmr_parent_id, 'thane', 'Thane', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'kalyan-dombivli', 'Kalyan-Dombivli', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'navi-mumbai', 'Navi Mumbai', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'ulhasnagar', 'Ulhasnagar', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'bhiwandi-nizampur', 'Bhiwandi-Nizampur', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'vasai-virar', 'Vasai-Virar', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'mira-bhayandar', 'Mira-Bhayandar', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'panvel', 'Panvel', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal corporation jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal corporation"}'::jsonb),
    (mmr_parent_id, 'ambarnath', 'Ambarnath', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'kulgaon-badlapur', 'Kulgaon-Badlapur', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'matheran', 'Matheran', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'karjat', 'Karjat', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'khopoli', 'Khopoli', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'pen', 'Pen', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'uran', 'Uran', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'alibag', 'Alibag', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'palghar', 'Palghar', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed municipal council jurisdiction.', '{"mmr_urban_local_body_kind":"Municipal council"}'::jsonb),
    (mmr_parent_id, 'khalapur', 'Khalapur', 'administrative_area', 'MMRDA About MMR', 'MMRDA-listed nagar panchayat jurisdiction.', '{"mmr_urban_local_body_kind":"Nagar panchayat"}'::jsonb)
  ON CONFLICT (slug) DO NOTHING;
END $$;

-- Keep the observation's declared geography level aligned with its geo_node.
CREATE OR REPLACE FUNCTION public.fn_guard_market_observation_geo_level()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  registered_level public.location_level;
BEGIN
  SELECT level INTO registered_level
  FROM public.geo_nodes
  WHERE id = NEW.geo_node_id;

  IF registered_level IS NULL THEN
    RAISE EXCEPTION 'Market observation geography node does not exist.';
  END IF;

  IF NEW.location_level IS DISTINCT FROM registered_level THEN
    RAISE EXCEPTION 'Observation location_level % does not match geography node level %.',
      NEW.location_level, registered_level;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_market_observation_geo_level ON public.market_observations;
CREATE TRIGGER guard_market_observation_geo_level
  BEFORE INSERT OR UPDATE OF geo_node_id, location_level ON public.market_observations
  FOR EACH ROW EXECUTE FUNCTION public.fn_guard_market_observation_geo_level();
