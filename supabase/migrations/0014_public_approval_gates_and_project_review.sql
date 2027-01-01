-- LANDX Migration 0014: require verified records for public listings/projects
-- and provide an auditable admin review path for project records.

DROP POLICY IF EXISTS "properties_public_read" ON public.properties;
CREATE POLICY "properties_public_read" ON public.properties
  FOR SELECT USING (
    (
      listing_status = 'published'
      AND verification_status = 'verified'
      AND is_synthetic_demo = false
    )
    OR seller_user_id = auth.uid()
    OR public.auth_has_role('admin')
  );

DROP POLICY IF EXISTS "projects_public_read" ON public.projects_buildings;
CREATE POLICY "projects_public_read" ON public.projects_buildings
  FOR SELECT USING (
    verification_status = 'verified'
    OR public.auth_has_role('admin')
  );

CREATE INDEX IF NOT EXISTS idx_projects_review_queue
  ON public.projects_buildings(verification_status, created_at);

DROP POLICY IF EXISTS "property_images_read" ON public.property_images;
CREATE POLICY "property_images_read" ON public.property_images
  FOR SELECT USING (
    uploader_id = auth.uid()
    OR public.auth_has_role('admin')
    OR EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.listing_status = 'published'
        AND p.verification_status = 'verified'
        AND p.is_synthetic_demo = false
    )
  );

CREATE OR REPLACE FUNCTION public.fn_admin_review_project(
  p_project_id uuid,
  p_approve boolean,
  p_rera_registration_no text DEFAULT NULL,
  p_rera_verification_url text DEFAULT NULL,
  p_evidence_note text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_project public.projects_buildings%ROWTYPE;
  v_registration_no text := NULLIF(BTRIM(p_rera_registration_no), '');
  v_evidence_url text := NULLIF(BTRIM(p_rera_verification_url), '');
  v_evidence_note text := NULLIF(BTRIM(p_evidence_note), '');
BEGIN
  IF v_uid IS NULL OR NOT public.auth_has_role('admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;

  IF v_evidence_note IS NULL THEN
    RAISE EXCEPTION 'A review note is required for either project decision';
  END IF;

  IF p_approve AND v_evidence_url IS NULL THEN
    RAISE EXCEPTION 'An evidence URL is required to verify a project';
  END IF;

  IF v_evidence_url IS NOT NULL AND v_evidence_url !~* '^https?://' THEN
    RAISE EXCEPTION 'Evidence URL must be an http or https URL';
  END IF;

  SELECT * INTO v_project
  FROM public.projects_buildings
  WHERE id = p_project_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  UPDATE public.projects_buildings
  SET verification_status = CASE
        WHEN p_approve THEN 'verified'::public.verification_status
        ELSE 'rejected'::public.verification_status
      END,
      rera_registration_no = COALESCE(v_registration_no, rera_registration_no),
      rera_verification_url = COALESCE(v_evidence_url, rera_verification_url),
      verification_evidence_note = COALESCE(v_evidence_note, verification_evidence_note),
      updated_at = now()
  WHERE id = p_project_id;

  INSERT INTO public.audit_logs (actor_user_id, action, target_table, target_id, metadata)
  VALUES (
    v_uid,
    CASE WHEN p_approve THEN 'project_approved' ELSE 'project_rejected' END,
    'projects_buildings',
    p_project_id::text,
    jsonb_build_object(
      'previous_status', v_project.verification_status,
      'verification_status', CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,
      'rera_registration_no', v_registration_no,
      'evidence_url', v_evidence_url,
      'evidence_note', v_evidence_note
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_admin_review_project(uuid, boolean, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_admin_review_project(uuid, boolean, text, text, text) TO authenticated;
