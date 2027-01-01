-- LANDX Migration 0015: give verified builders a real, review-gated project intake.
-- Public project discovery remains limited to admin-verified records.

BEGIN;

ALTER TABLE public.projects_buildings
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "projects_public_read" ON public.projects_buildings;
CREATE POLICY "projects_public_read" ON public.projects_buildings
  FOR SELECT TO anon, authenticated
  USING (
    verification_status = 'verified'
    OR submitted_by = auth.uid()
    OR public.auth_has_role('admin')
  );

DROP POLICY IF EXISTS "builder_project_insert_pending" ON public.projects_buildings;
CREATE POLICY "builder_project_insert_pending" ON public.projects_buildings
  FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND verification_status = 'pending'
    AND is_public_landmark = false
    AND (public.auth_has_role('builder') OR public.auth_has_role('admin'))
  );

CREATE INDEX IF NOT EXISTS idx_projects_submitted_by_created
  ON public.projects_buildings(submitted_by, created_at DESC)
  WHERE submitted_by IS NOT NULL;

COMMIT;
