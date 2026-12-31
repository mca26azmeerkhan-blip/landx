-- Public postal search metadata for published listings. It is not a valuation geography.
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS postal_code text;

ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_postal_code_format;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_postal_code_format
  CHECK (postal_code IS NULL OR postal_code ~ '^[1-9][0-9]{5}$');

CREATE INDEX IF NOT EXISTS idx_properties_postal_code_published
  ON public.properties (postal_code, listing_status)
  WHERE postal_code IS NOT NULL;
