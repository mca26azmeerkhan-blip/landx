-- LANDX Migration 0011: separately stage city-level RBI house-price indices.
-- HPI values are index points, never INR/sq ft observations.

BEGIN;

CREATE TABLE IF NOT EXISTS public.housing_price_index_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES public.price_sources(id) ON DELETE RESTRICT,
  geography_label text NOT NULL,
  geography_scope text NOT NULL DEFAULT 'city' CHECK (geography_scope = 'city'),
  fiscal_year text NOT NULL,
  quarter text NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
  period_start date NOT NULL,
  period_end date NOT NULL,
  base_year text NOT NULL,
  index_value numeric(12, 2) NOT NULL CHECK (index_value > 0),
  is_provisional boolean NOT NULL DEFAULT true,
  source_url text NOT NULL,
  supporting_source_url text,
  source_citation text NOT NULL,
  notes text,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_hpi_period_valid CHECK (period_end >= period_start),
  CONSTRAINT uq_hpi_source_geography_period UNIQUE (source_id, geography_label, period_start, base_year)
);

ALTER TABLE public.housing_price_index_observations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hpi_public_verified_read" ON public.housing_price_index_observations;
CREATE POLICY "hpi_public_verified_read" ON public.housing_price_index_observations
  FOR SELECT TO anon, authenticated
  USING (verification_status = 'verified' OR public.auth_has_role('admin'));

DROP POLICY IF EXISTS "hpi_admin_write" ON public.housing_price_index_observations;
CREATE POLICY "hpi_admin_write" ON public.housing_price_index_observations
  FOR ALL TO authenticated
  USING (public.auth_has_role('admin'))
  WITH CHECK (public.auth_has_role('admin'));

GRANT SELECT ON public.housing_price_index_observations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.housing_price_index_observations TO authenticated;

CREATE OR REPLACE VIEW public.v_verified_housing_price_index_observations
WITH (security_invoker = true)
AS
SELECT
  h.id,
  h.geography_label,
  h.geography_scope,
  h.fiscal_year,
  h.quarter,
  h.period_start,
  h.period_end,
  h.base_year,
  h.index_value,
  h.is_provisional,
  h.source_url,
  h.supporting_source_url,
  h.source_citation,
  h.notes,
  s.code AS source_code,
  s.name AS source_name
FROM public.housing_price_index_observations h
JOIN public.price_sources s ON s.id = h.source_id
WHERE h.verification_status = 'verified';

GRANT SELECT ON public.v_verified_housing_price_index_observations TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_admin_review_hpi_observation(
  p_observation_id uuid,
  p_approve boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_observation public.housing_price_index_observations%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.auth_has_role('admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;

  SELECT * INTO v_observation
  FROM public.housing_price_index_observations
  WHERE id = p_observation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HPI observation not found';
  END IF;

  IF v_observation.verification_status <> 'pending'::public.verification_status THEN
    RAISE EXCEPTION 'Only pending HPI observations can be reviewed';
  END IF;

  UPDATE public.housing_price_index_observations
  SET verification_status = CASE
        WHEN p_approve THEN 'verified'::public.verification_status
        ELSE 'rejected'::public.verification_status
      END,
      reviewed_by = v_uid,
      reviewed_at = now()
  WHERE id = p_observation_id;

  INSERT INTO public.audit_logs (actor_user_id, action, target_table, target_id, metadata)
  VALUES (
    v_uid,
    CASE WHEN p_approve THEN 'hpi_observation_approved' ELSE 'hpi_observation_rejected' END,
    'housing_price_index_observations',
    p_observation_id::text,
    jsonb_build_object(
      'geography_label', v_observation.geography_label,
      'period', v_observation.fiscal_year || ' ' || v_observation.quarter,
      'base_year', v_observation.base_year
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_admin_review_hpi_observation(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_admin_review_hpi_observation(uuid, boolean) TO authenticated;

-- RBI Q2 FY 2026-27 city HPI values. These are intentionally pending review:
-- the city values were cross-checked in a public RBI-derived dataset and reporting,
-- while the primary RBI DBIE city-series export must be confirmed by an admin.
INSERT INTO public.housing_price_index_observations (
  source_id,
  geography_label,
  fiscal_year,
  quarter,
  period_start,
  period_end,
  base_year,
  index_value,
  is_provisional,
  source_url,
  supporting_source_url,
  source_citation,
  notes
)
SELECT
  s.id,
  staged.geography_label,
  '2026-27',
  'Q2',
  DATE '2026-07-01',
  DATE '2026-09-30',
  '2022-23',
  staged.index_value,
  true,
  'https://data.rbi.org.in/DBIE/#/dbie/home',
  'https://dataful.in/datasets/17611',
  'Reserve Bank of India DBIE, House Price Index (base 2022-23 = 100), Q2 2026-27; supporting RBI-derived dataset last updated 18 December 2026.',
  'City-level index, not a rupee-per-square-foot price. Cross-checked against published city table; verify the exact city series in RBI DBIE before approval. Provisional quarter.'
FROM public.price_sources s
CROSS JOIN (VALUES
  ('Mumbai', 110.83::numeric),
  ('Thane', 118.76::numeric)
) AS staged(geography_label, index_value)
WHERE s.code = 'RBI_HPI'
ON CONFLICT (source_id, geography_label, period_start, base_year) DO NOTHING;

COMMIT;
