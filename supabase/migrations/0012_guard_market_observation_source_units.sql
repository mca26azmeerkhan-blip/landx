-- LANDX Migration 0012: enforce source / unit semantics for ₹ per sq ft rows.
-- RBI and NHB HPI values are index points and must stay in the HPI table.

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_guard_market_observation_source_semantics()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_source_code text;
  v_price_type text := NEW.price_type::text;
BEGIN
  -- Reviews only change status/reviewer metadata. Re-check source semantics
  -- when a row is first staged or its source, price type, or evidence changes.
  IF TG_OP = 'UPDATE'
     AND NEW.source_id IS NOT DISTINCT FROM OLD.source_id
     AND NEW.price_type IS NOT DISTINCT FROM OLD.price_type
     AND NEW.notes IS NOT DISTINCT FROM OLD.notes THEN
    RETURN NEW;
  END IF;

  SELECT code INTO v_source_code
  FROM public.price_sources
  WHERE id = NEW.source_id;

  IF v_source_code IS NULL THEN
    RAISE EXCEPTION 'Market observation source does not exist';
  END IF;

  IF length(trim(coalesce(NEW.notes, ''))) < 12 THEN
    RAISE EXCEPTION 'Add source evidence in notes (report/table, deed reference, or source URL)';
  END IF;

  IF v_source_code IN ('RBI_HPI', 'NHB_RESIDEX') THEN
    RAISE EXCEPTION '% contains index points, not ₹/sq ft; use the HPI observation table', v_source_code;
  ELSIF v_source_code = 'IGR_EASR' AND v_price_type <> 'government_reference' THEN
    RAISE EXCEPTION 'IGR_EASR can only be used for government_reference observations';
  ELSIF v_source_code = 'LICENSED_PROVIDERS'
        AND v_price_type NOT IN ('transaction', 'asking', 'rental') THEN
    RAISE EXCEPTION 'LICENSED_PROVIDERS does not support this market observation type';
  ELSIF v_source_code = 'OWNER_BUILDER_PORTAL'
        AND v_price_type NOT IN ('asking', 'rental') THEN
    RAISE EXCEPTION 'OWNER_BUILDER_PORTAL can only support asking and rental observations';
  ELSIF v_source_code NOT IN ('IGR_EASR', 'LICENSED_PROVIDERS', 'OWNER_BUILDER_PORTAL') THEN
    RAISE EXCEPTION '% is not a direct price observation source', v_source_code;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_market_observation_source_semantics
  ON public.market_observations;
CREATE TRIGGER trg_guard_market_observation_source_semantics
BEFORE INSERT OR UPDATE OF source_id, price_type, notes
ON public.market_observations
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_market_observation_source_semantics();

COMMIT;
