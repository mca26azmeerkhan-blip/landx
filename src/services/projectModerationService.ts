import { getSupabaseClient } from '@/lib/supabase';
import type { PropertyCategory } from '@/types/market';

export interface ProjectGeoOption {
  id: string;
  slug: string;
  name: string;
}

export interface ProjectDirectoryRecord {
  id: string;
  slug: string;
  name: string;
  developerName: string | null;
  localitySlug: string;
  localityName: string;
  category: PropertyCategory;
  verificationEvidenceNote: string;
  reraRegistrationNo: string | null;
  reraVerificationUrl: string | null;
  sourceUrl: string | null;
  specs: Record<string, unknown>;
}

export interface BuilderProjectSubmissionRecord {
  id: string;
  name: string;
  developerName: string | null;
  localityName: string;
  category: PropertyCategory;
  verificationStatus: string;
  verificationEvidenceNote: string;
  reraRegistrationNo: string | null;
  createdAt: string;
}

export interface AdminProjectReviewRecord {
  id: string;
  name: string;
  slug: string;
  developerName: string | null;
  localityName: string;
  verificationStatus: string;
  verificationEvidenceNote: string;
  reraRegistrationNo: string | null;
  reraVerificationUrl: string | null;
  sourceUrl: string | null;
  isPublicLandmark: boolean;
}

export async function fetchProjectGeoOptions(): Promise<{
  ok: boolean;
  geographies: ProjectGeoOption[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, geographies: [], error: 'Supabase is not configured.' };
  const { data, error } = await client.from('geo_nodes').select('id, slug, name').order('name');
  if (error) return { ok: false, geographies: [], error: error.message };
  return { ok: true, geographies: data ?? [] };
}

export async function fetchVerifiedProjectDirectory(): Promise<{
  ok: boolean;
  projects: ProjectDirectoryRecord[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, projects: [], error: 'Supabase is not configured.' };

  const [projectsRes, geoRes] = await Promise.all([
    client
      .from('projects_buildings')
      .select('id, geo_node_id, slug, name, developer_name, property_category, verification_evidence_note, rera_registration_no, rera_verification_url, source_url, specs')
      .eq('verification_status', 'verified')
      .order('name'),
    client.from('geo_nodes').select('id, slug, name'),
  ]);
  if (projectsRes.error || geoRes.error) {
    return {
      ok: false,
      projects: [],
      error: projectsRes.error?.message ?? geoRes.error?.message ?? 'Could not load verified projects.',
    };
  }

  const geographyById = new Map((geoRes.data ?? []).map((row) => [row.id, row]));
  return {
    ok: true,
    projects: (projectsRes.data ?? []).map((row) => {
      const geography = geographyById.get(row.geo_node_id);
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        developerName: row.developer_name,
        localitySlug: geography?.slug ?? '',
        localityName: geography?.name ?? 'MMR locality unavailable',
        category: row.property_category,
        verificationEvidenceNote: row.verification_evidence_note,
        reraRegistrationNo: row.rera_registration_no,
        reraVerificationUrl: row.rera_verification_url,
        sourceUrl: row.source_url,
        specs: row.specs && typeof row.specs === 'object' && !Array.isArray(row.specs)
          ? row.specs as Record<string, unknown>
          : {},
      };
    }),
  };
}

export async function fetchOwnBuilderProjectSubmissions(userId: string): Promise<{
  ok: boolean;
  projects: BuilderProjectSubmissionRecord[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, projects: [], error: 'Supabase is not configured.' };
  const [projectsRes, geoRes] = await Promise.all([
    client
      .from('projects_buildings')
      .select('id, geo_node_id, name, developer_name, property_category, verification_status, verification_evidence_note, rera_registration_no, created_at')
      .eq('submitted_by', userId)
      .order('created_at', { ascending: false }),
    client.from('geo_nodes').select('id, name'),
  ]);
  if (projectsRes.error || geoRes.error) {
    return {
      ok: false,
      projects: [],
      error: projectsRes.error?.message ?? geoRes.error?.message ?? 'Could not load your project submissions.',
    };
  }
  const geographyById = new Map((geoRes.data ?? []).map((row) => [row.id, row.name]));
  return {
    ok: true,
    projects: (projectsRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      developerName: row.developer_name,
      localityName: geographyById.get(row.geo_node_id) ?? 'MMR locality unavailable',
      category: row.property_category,
      verificationStatus: row.verification_status,
      verificationEvidenceNote: row.verification_evidence_note,
      reraRegistrationNo: row.rera_registration_no,
      createdAt: row.created_at,
    })),
  };
}

export async function submitBuilderProject(input: {
  userId: string;
  geographyId: string;
  name: string;
  developerName: string;
  category: PropertyCategory;
  reraRegistrationNo: string;
  evidenceUrl: string;
  evidenceNote: string;
}): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase is not configured.' };

  const projectName = input.name.trim();
  const developerName = input.developerName.trim();
  const evidenceNote = input.evidenceNote.trim();
  let evidenceUrl: URL;
  try {
    evidenceUrl = new URL(input.evidenceUrl.trim());
  } catch {
    return { ok: false, message: 'Enter a valid official evidence URL.' };
  }
  if (evidenceUrl.protocol !== 'https:') {
    return { ok: false, message: 'Evidence links must use HTTPS.' };
  }
  if (!projectName || !developerName || !evidenceNote) {
    return { ok: false, message: 'Project, developer, and evidence details are required.' };
  }

  const normalizedSlug = projectName
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'project';
  const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Date.now().toString(36);
  const { error } = await client.from('projects_buildings').insert({
    geo_node_id: input.geographyId,
    slug: `builder-${normalizedSlug}-${suffix}`,
    name: projectName,
    developer_name: developerName,
    property_category: input.category,
    rera_registration_no: input.reraRegistrationNo.trim() || null,
    rera_verification_url: evidenceUrl.toString(),
    source_url: evidenceUrl.toString(),
    verification_status: 'pending',
    verification_evidence_note: evidenceNote,
    is_public_landmark: false,
    submitted_by: input.userId,
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Project saved to the admin review queue. It will appear publicly only after evidence review.' };
}

export async function fetchAdminProjectReviewQueue(): Promise<{
  ok: boolean;
  projects: AdminProjectReviewRecord[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, projects: [], error: 'Supabase is not configured.' };

  try {
    const [projectsRes, geoRes] = await Promise.all([
      client
        .from('projects_buildings')
        .select('id, slug, name, developer_name, geo_node_id, verification_status, verification_evidence_note, rera_registration_no, rera_verification_url, source_url, is_public_landmark')
        .in('verification_status', ['unverified', 'pending'])
        .order('created_at', { ascending: true }),
      client.from('geo_nodes').select('id, name'),
    ]);

    if (projectsRes.error || geoRes.error) {
      return {
        ok: false,
        projects: [],
        error: projectsRes.error?.message ?? geoRes.error?.message ?? 'Could not load project review records.',
      };
    }

    const geoNames = new Map((geoRes.data ?? []).map((row) => [row.id, row.name]));
    return {
      ok: true,
      projects: (projectsRes.data ?? []).map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        developerName: row.developer_name,
        localityName: geoNames.get(row.geo_node_id) ?? 'MMR locality unavailable',
        verificationStatus: row.verification_status,
        verificationEvidenceNote: row.verification_evidence_note,
        reraRegistrationNo: row.rera_registration_no,
        reraVerificationUrl: row.rera_verification_url,
        sourceUrl: row.source_url,
        isPublicLandmark: row.is_public_landmark,
      })),
    };
  } catch (error) {
    return {
      ok: false,
      projects: [],
      error: error instanceof Error ? error.message : 'Could not load project review records.',
    };
  }
}

export async function reviewProjectRecord(input: {
  projectId: string;
  approve: boolean;
  reraRegistrationNo?: string;
  evidenceUrl?: string;
  evidenceNote: string;
}): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase is not configured.' };

  try {
    const { error } = await client.rpc('fn_admin_review_project', {
      p_project_id: input.projectId,
      p_approve: input.approve,
      p_rera_registration_no: input.reraRegistrationNo?.trim() || null,
      p_rera_verification_url: input.evidenceUrl?.trim() || null,
      p_evidence_note: input.evidenceNote.trim(),
    });
    if (error) return { ok: false, message: error.message };
    return {
      ok: true,
      message: input.approve ? 'Project verified and published on the public map.' : 'Project review rejected and recorded.',
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Project review failed.' };
  }
}
