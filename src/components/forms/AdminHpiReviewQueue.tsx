import { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common';
import {
  loadPendingHpiObservations,
  reviewHpiObservation,
  type HpiObservationRecord,
} from '@/services/hpiObservationsService';

export function AdminHpiReviewQueue({ isAdmin }: { isAdmin: boolean }) {
  const [rows, setRows] = useState<HpiObservationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    const result = await loadPendingHpiObservations();
    setRows(result.rows);
    setError(result.error);
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const review = async (id: string, approve: boolean) => {
    setBusyId(id);
    const result = await reviewHpiObservation(id, approve);
    if (result.ok) {
      setRows((current) => current.filter((row) => row.id !== id));
      setError(null);
    } else {
      setError(result.error ?? 'The HPI review action failed.');
    }
    setBusyId(null);
  };

  if (!isAdmin) return null;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>City HPI review queue</CardTitle>
          <CardDescription>Verify each source and period before approving. Approval publishes only the index series; it does not create ₹/sq ft observations.</CardDescription>
        </div>
        <Badge variant={rows.length > 0 ? 'warning' : 'neutral'}>{rows.length} pending</Badge>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-xs text-text-secondary">Loading city-index queue…</p>
        ) : error ? (
          <div className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
            {error.match(/housing_price_index|v_verified_housing_price_index/i)
              ? 'Apply migration 0011 to create the city-index review queue.'
              : error}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-xs text-text-secondary">No pending city-index rows.</p>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <article key={row.id} className="rounded-lg border border-border bg-canvas/70 p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-text-primary">{row.geographyLabel}</p>
                      <Badge variant="warning">Pending source check</Badge>
                      {row.isProvisional && <Badge variant="neutral">Provisional</Badge>}
                    </div>
                    <p className="mt-1 text-[11px] text-text-secondary">
                      {row.quarter} FY {row.fiscalYear} · {row.indexValue.toFixed(2)} index points · base {row.baseYear}
                    </p>
                    <p className="mt-1 text-[10px] text-text-muted">{row.sourceName} ({row.sourceCode}) · {row.sourceCitation}</p>
                    {row.notes && <p className="mt-1 text-[10px] text-warning">{row.notes}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a className="inline-flex items-center gap-1 text-[11px] text-info hover:underline" href={row.sourceUrl} target="_blank" rel="noreferrer">
                      RBI DBIE <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    {row.supportingSourceUrl && (
                      <a className="inline-flex items-center gap-1 text-[11px] text-info hover:underline" href={row.supportingSourceUrl} target="_blank" rel="noreferrer">
                        Data copy <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="primary"
                      loading={busyId === row.id}
                      disabled={busyId !== null && busyId !== row.id}
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => void review(row.id, true)}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId !== null}
                      leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => void review(row.id, false)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
