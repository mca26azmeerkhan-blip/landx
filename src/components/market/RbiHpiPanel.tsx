import { useEffect, useState } from 'react';
import { ExternalLink, TrendingUp } from 'lucide-react';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common';
import { loadVerifiedHpiObservations, type HpiObservationRecord } from '@/services/hpiObservationsService';

export function RbiHpiPanel() {
  const [rows, setRows] = useState<HpiObservationRecord[]>([]);
  const [loading, setLoading] = useState(import.meta.env.MODE !== 'test');
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [queryError, setQueryError] = useState(false);

  useEffect(() => {
    // Route tests must stay offline even when a developer has .env.local set.
    if (import.meta.env.MODE === 'test') return;
    let active = true;
    void loadVerifiedHpiObservations().then((result) => {
      if (!active) return;
      setRows(result.rows);
      setMigrationMissing(Boolean(result.error && /housing_price_index|v_verified_housing_price_index/i.test(result.error)));
      setQueryError(Boolean(result.error && !/housing_price_index|v_verified_housing_price_index/i.test(result.error)));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>RBI city house price index</CardTitle>
          <CardDescription>
            Citywide residential price movement. Index points use the 2022–23 base and are not prices per sq ft.
          </CardDescription>
        </div>
        <Badge variant="info" icon={<TrendingUp className="h-3 w-3" aria-hidden="true" />}>
          RBI HPI
        </Badge>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-xs text-text-secondary">Loading published city index…</p>
        ) : migrationMissing ? (
          <p className="text-xs text-text-secondary">Apply migration 0011 to enable the separately reviewed city-index series.</p>
        ) : queryError ? (
          <p className="text-xs text-warning">Could not load the RBI city-index series. Check the live Supabase connection and try again.</p>
        ) : rows.length === 0 ? (
          <p className="text-xs text-text-secondary">No admin-approved RBI city-index records yet. Local ₹/sq ft observations remain a separate dataset.</p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {rows.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-text-primary">{row.geographyLabel}</p>
                  <p className="text-[11px] text-text-muted">{row.quarter} FY {row.fiscalYear} · Base {row.baseYear}</p>
                </div>
                <div className="flex items-center gap-2">
                  {row.isProvisional && <Badge variant="warning">Provisional</Badge>}
                  <span className="text-sm font-semibold tabular-nums text-text-primary">{row.indexValue.toFixed(2)}</span>
                  <a
                    className="rounded p-1 text-info hover:bg-panel-elevated"
                    href={row.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open RBI source for ${row.geographyLabel}`}
                    title="Open RBI source"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] leading-relaxed text-text-muted">
          RBI publishes city-level HPI for Mumbai and Thane. It does not provide Kurla or all-MMR-locality prices in this series.
        </p>
      </CardContent>
    </Card>
  );
}
