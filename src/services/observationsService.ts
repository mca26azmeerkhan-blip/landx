import { getSupabaseClient } from '@/lib/supabase';
import type { LocationLevel, MarketObservationRecord, ObservationGeoOption } from '@/types/kurla';
import type { ImportJobSummary } from '@/hooks/useMarketObservations';

export interface SupabaseObservationLoadResult {
  connected: boolean;
  verified: MarketObservationRecord[];
  pending: MarketObservationRecord[];
  importJobs: ImportJobSummary[];
  geoNodes: ObservationGeoOption[];
  error: string | null;
  /** Admin-only rows are deliberately separate from public verified data. */
  adminQueueError: string | null;
}

export async function loadObservationsFromSupabase(
  isAdmin: boolean
): Promise<SupabaseObservationLoadResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      connected: false,
      verified: [],
      pending: [],
      importJobs: [],
      geoNodes: [],
      error: null,
      adminQueueError: null,
    };
  }

  try {
    const verifiedRes = await client
      .from('v_verified_locality_observations')
      .select('*')
      .order('observation_date', { ascending: true });

    if (verifiedRes.error) {
      return {
        connected: false,
        verified: [],
        pending: [],
        importJobs: [],
        geoNodes: [],
        error: verifiedRes.error.message,
        adminQueueError: null,
      };
    }

    const verified: MarketObservationRecord[] = (verifiedRes.data ?? []).map((row) => ({
      id: row.id,
      geoSlug: row.geo_slug,
      geoName: row.geo_name,
      projectId: row.project_id ?? undefined,
      sourceCode: row.source_code,
      sourceName: row.source_name,
      observationDate: row.observation_date,
      collectionDate: row.collection_date,
      locationLevel: row.location_level as LocationLevel,
      category: row.property_category,
      priceType: row.price_type,
      areaBasis: row.area_basis,
      pricePerSqftInr: row.price_per_sqft_inr,
      monthlyRentPerSqftInr: row.monthly_rent_per_sqft_inr,
      sampleCount: row.sample_count,
      verificationStatus: 'verified',
      confidence: row.confidence_level,
      isSyntheticDemo: false,
    }));

    let pending: MarketObservationRecord[] = [];
    let importJobs: ImportJobSummary[] = [];
    let geoNodes: ObservationGeoOption[] = [];

    let adminQueueError: string | null = null;
    if (isAdmin) {
      const [pendingRes, jobsRes, geoRes, srcRes] = await Promise.all([
        client
          .from('market_observations')
          .select('*')
          .eq('verification_status', 'pending')
          .order('created_at', { ascending: false }),
        client.from('data_import_jobs').select('*').order('created_at', { ascending: false }),
        client.from('geo_nodes').select('id, slug, name, level'),
        client.from('price_sources').select('id, code, name'),
      ]);

      const queueError = pendingRes.error ?? jobsRes.error ?? geoRes.error ?? srcRes.error;
      if (!geoRes.error) {
        geoNodes = (geoRes.data ?? []).map((row) => ({
          slug: row.slug,
          name: row.name,
          level: row.level as LocationLevel,
        }));
      }
      if (queueError) {
        // An unavailable queue must never be presented as an empty queue.
        adminQueueError = queueError.message;
      } else {
        const geoMap = new Map((geoRes.data ?? []).map((g) => [g.id, g]));
        const srcMap = new Map((srcRes.data ?? []).map((s) => [s.id, s]));

        pending = (pendingRes.data ?? []).map((row) => {
          const g = geoMap.get(row.geo_node_id);
          const s = srcMap.get(row.source_id);
          return {
            id: row.id,
            geoSlug: g?.slug ?? 'unknown',
            geoName: g?.name ?? 'Unknown Node',
            projectId: row.project_id ?? undefined,
            sourceCode: s?.code ?? 'UNKNOWN',
            sourceName: s?.name ?? 'Unknown Source',
            observationDate: row.observation_date,
            collectionDate: row.collection_date,
            locationLevel: row.location_level as LocationLevel,
            category: row.property_category,
            priceType: row.price_type,
            areaBasis: row.area_basis,
            pricePerSqftInr: row.price_per_sqft_inr,
            monthlyRentPerSqftInr: row.monthly_rent_per_sqft_inr,
            sampleCount: row.sample_count,
            verificationStatus: row.verification_status,
            confidence: row.confidence_level,
            isSyntheticDemo: row.is_synthetic_demo,
            notes: row.notes ?? undefined,
          };
        });

        importJobs = (jobsRes.data ?? []).map((j) => ({
          id: j.id,
          fileName: j.file_name,
          totalRows: j.total_rows,
          acceptedCount: j.accepted_rows,
          rejectedCount: j.rejected_rows,
          duplicateCount: 0,
          importedAt: j.created_at.slice(0, 19).replace('T', ' '),
          persistenceStatus: 'supabase',
        }));
      }
    }

    return { connected: true, verified, pending, importJobs, geoNodes, error: null, adminQueueError };
  } catch (err) {
    return {
      connected: false,
      verified: [],
      pending: [],
      importJobs: [],
      geoNodes: [],
      error: err instanceof Error ? err.message : 'Failed loading market observations.',
      adminQueueError: null,
    };
  }
}

export async function persistCsvBatchToSupabase(input: {
  fileName: string;
  userId: string;
  totalRows: number;
  rejectedCount: number;
  validationErrors: string[];
  accepted: MarketObservationRecord[];
}): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  if (input.accepted.length === 0) return { ok: false, error: 'No accepted rows to persist.' };

  const [geoRes, srcRes] = await Promise.all([
    client.from('geo_nodes').select('id, slug'),
    client.from('price_sources').select('id, code'),
  ]);

  if (geoRes.error || srcRes.error) {
    return { ok: false, error: geoRes.error?.message ?? srcRes.error?.message };
  }

  const geoIdBySlug = new Map((geoRes.data ?? []).map((g) => [g.slug, g.id]));
  const srcIdByCode = new Map((srcRes.data ?? []).map((s) => [s.code, s.id]));

  const missingGeoSlug = input.accepted.find((row) => !geoIdBySlug.has(row.geoSlug))?.geoSlug;
  if (missingGeoSlug) {
    return {
      ok: false,
      error: `Geography "${missingGeoSlug}" is not in the live database. Apply its geography migration before importing.`,
    };
  }

  const missingSourceCode = input.accepted.find((row) => !srcIdByCode.has(row.sourceCode))?.sourceCode;
  if (missingSourceCode) {
    return { ok: false, error: `Source code ${missingSourceCode} not found in price_sources.` };
  }

  const distinctSources = new Set(input.accepted.map((row) => row.sourceCode));
  if (distinctSources.size > 1) {
    return {
      ok: false,
      error: 'Each CSV import job can use one source. Split rows by source_code and import each file separately.',
    };
  }

  const primarySourceId = srcIdByCode.get(input.accepted[0]!.sourceCode);
  if (!primarySourceId) {
    return { ok: false, error: `Source code ${input.accepted[0]!.sourceCode} not found in price_sources.` };
  }

  const jobRes = await client
    .from('data_import_jobs')
    .insert({
      source_id: primarySourceId,
      imported_by: input.userId,
      file_name: input.fileName,
      total_rows: input.totalRows,
      accepted_rows: input.accepted.length,
      rejected_rows: input.rejectedCount,
      validation_errors: input.validationErrors,
      status: 'pending_review',
    })
    .select('id')
    .single();

  if (jobRes.error || !jobRes.data) {
    return { ok: false, error: jobRes.error?.message ?? 'Could not create import job record.' };
  }

  const rowsToInsert = input.accepted.map((row) => ({
    geo_node_id: geoIdBySlug.get(row.geoSlug)!,
    source_id: srcIdByCode.get(row.sourceCode)!,
    import_job_id: jobRes.data.id,
    observation_date: row.observationDate,
    collection_date: row.collectionDate,
    location_level: row.locationLevel,
    property_category: row.category,
    price_type: row.priceType,
    area_basis: row.areaBasis,
    price_per_sqft_inr: row.pricePerSqftInr,
    monthly_rent_per_sqft_inr: row.monthlyRentPerSqftInr,
    sample_count: row.sampleCount,
    verification_status: 'pending' as const,
    confidence_level: row.confidence,
    is_synthetic_demo: false,
    notes: row.notes ?? null,
  }));

  const insertRes = await client.from('market_observations').insert(rowsToInsert);
  if (insertRes.error) {
    const cleanupRes = await client.from('data_import_jobs').delete().eq('id', jobRes.data.id);
    if (cleanupRes.error) {
      return {
        ok: false,
        error: `${insertRes.error.message} Import job cleanup also failed: ${cleanupRes.error.message}`,
      };
    }
    return { ok: false, error: insertRes.error.message };
  }

  return { ok: true };
}

export async function reviewObservationInSupabase(
  observationId: string,
  approve: boolean
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };

  try {
    const { error } = await client.rpc('fn_admin_review_observation', {
      p_observation_id: observationId,
      p_approve: approve,
    });

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not complete the live observation review request.',
    };
  }
}
