import { getSupabaseClient } from '@/lib/supabase';

export interface HpiObservationRecord {
  id: string;
  geographyLabel: string;
  fiscalYear: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  periodStart: string;
  periodEnd: string;
  baseYear: string;
  indexValue: number;
  isProvisional: boolean;
  sourceCode: string;
  sourceName: string;
  sourceUrl: string;
  supportingSourceUrl: string | null;
  sourceCitation: string;
  notes: string | null;
}

export interface HpiObservationsResult {
  rows: HpiObservationRecord[];
  error: string | null;
}

function mapHpiRow(row: {
  id: string;
  geography_label: string;
  fiscal_year: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  period_start: string;
  period_end: string;
  base_year: string;
  index_value: number;
  is_provisional: boolean;
  source_code: string;
  source_name: string;
  source_url: string;
  supporting_source_url: string | null;
  source_citation: string;
  notes: string | null;
}): HpiObservationRecord {
  return {
    id: row.id,
    geographyLabel: row.geography_label,
    fiscalYear: row.fiscal_year,
    quarter: row.quarter,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    baseYear: row.base_year,
    indexValue: row.index_value,
    isProvisional: row.is_provisional,
    sourceCode: row.source_code,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    supportingSourceUrl: row.supporting_source_url,
    sourceCitation: row.source_citation,
    notes: row.notes,
  };
}

export async function loadVerifiedHpiObservations(): Promise<HpiObservationsResult> {
  const client = getSupabaseClient();
  if (!client) return { rows: [], error: 'Supabase is not configured.' };

  const { data, error } = await client
    .from('v_verified_housing_price_index_observations')
    .select('*')
    .order('period_end', { ascending: false })
    .order('geography_label', { ascending: true });

  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []).map(mapHpiRow), error: null };
}

export async function loadPendingHpiObservations(): Promise<HpiObservationsResult> {
  const client = getSupabaseClient();
  if (!client) return { rows: [], error: 'Supabase is not configured.' };

  const { data, error } = await client
    .from('housing_price_index_observations')
    .select('id, geography_label, fiscal_year, quarter, period_start, period_end, base_year, index_value, is_provisional, source_url, supporting_source_url, source_citation, notes, source_id')
    .eq('verification_status', 'pending')
    .order('period_end', { ascending: false });

  if (error) return { rows: [], error: error.message };

  const sourceIds = [...new Set((data ?? []).map((row) => row.source_id))];
  const sourceMap = new Map<string, { code: string; name: string }>();
  if (sourceIds.length > 0) {
    const sourceRes = await client.from('price_sources').select('id, code, name').in('id', sourceIds);
    if (sourceRes.error) return { rows: [], error: sourceRes.error.message };
    for (const source of sourceRes.data ?? []) sourceMap.set(source.id, { code: source.code, name: source.name });
  }

  return {
    rows: (data ?? []).map((row) => {
      const source = sourceMap.get(row.source_id);
      return mapHpiRow({
        ...row,
        source_code: source?.code ?? 'UNKNOWN',
        source_name: source?.name ?? 'Unknown source',
      });
    }),
    error: null,
  };
}

export async function reviewHpiObservation(id: string, approve: boolean): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };

  const { error } = await client.rpc('fn_admin_review_hpi_observation', {
    p_observation_id: id,
    p_approve: approve,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}
