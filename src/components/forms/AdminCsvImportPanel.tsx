import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Check, Download, FileSpreadsheet, Plus, Upload, X } from 'lucide-react';
import {
  getLocalIsoDate,
  getMarketObservationSourceError,
  SAMPLE_OBSERVATION_CSV_TEMPLATE,
} from '@/lib/csvImporter';
import { formatInr } from '@/lib/formatters';
import { PRICE_TYPE_LABELS } from '@/lib/marketGuards';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { useToast } from '@/hooks/useToast';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import type { AreaBasis, ConfidenceLevel, PriceType, PropertyCategory } from '@/types/market';
import type { CsvImportSummary } from '@/types/kurla';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Select,
} from '@/components/common';

export function AdminCsvImportPanel() {
  const {
    pendingObservations,
    verifiedObservations,
    importJobs,
    observationGeoNodes,
    persistenceMode,
    loadingObservations,
    observationLoadError,
    adminQueueLoadError,
    reloadObservations,
    importCsvObservations,
    submitManualObservation,
    approveObservation,
    rejectObservation,
  } = useMarketObservations();
  const { pushToast } = useToast();

  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('manual-paste.csv');
  const [lastSummary, setLastSummary] = useState<CsvImportSummary | null>(null);
  const [reviewingObservationId, setReviewingObservationId] = useState<string | null>(null);

  // Manual observation entry state
  const [manualGeoSlug, setManualGeoSlug] = useState('');
  const [manualCategory, setManualCategory] = useState<PropertyCategory>('Residential');
  const [manualPriceType, setManualPriceType] = useState<Exclude<PriceType, 'synthetic_demo'>>(
    'government_reference'
  );
  const [manualAreaBasis, setManualAreaBasis] = useState<AreaBasis>('carpet');
  const [manualSourceCode, setManualSourceCode] = useState('IGR_EASR');
  const [manualDate, setManualDate] = useState(() => getLocalIsoDate());
  const [manualRate, setManualRate] = useState('');
  const [manualRent, setManualRent] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [manualConfidence, setManualConfidence] = useState<ConfidenceLevel>('Medium');

  const observationNodes = useMemo(
    () => [...observationGeoNodes].sort((a, b) => a.name.localeCompare(b.name)),
    [observationGeoNodes]
  );
  const isLiveImportReady =
    persistenceMode === 'supabase' &&
    !loadingObservations &&
    !observationLoadError &&
    !adminQueueLoadError &&
    observationNodes.length > 0;
  const isHeaderOnlyTemplate = Boolean(
    lastSummary?.totalRows === 0 &&
      lastSummary.errors.some((error) => error.message.includes('at least one observation row'))
  );

  useEffect(() => {
    if (observationNodes.some((node) => node.slug === manualGeoSlug)) return;
    const preferredNode =
      observationNodes.find((node) => node.slug === 'kurla-east') ??
      observationNodes.find((node) => node.level === 'neighbourhood' || node.level === 'sub_locality') ??
      observationNodes[0];
    setManualGeoSlug(preferredNode?.slug ?? '');
  }, [manualGeoSlug, observationNodes]);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setLastSummary(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([`${SAMPLE_OBSERVATION_CSV_TEMPLATE}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'landx-observation-template.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleRunCsvImport = async () => {
    const summary = await importCsvObservations(csvText, fileName);
    setLastSummary(summary);
    if (summary.persistenceStatus === 'failed') {
      pushToast({
        title: 'CSV was not saved to Supabase',
        description: summary.persistenceError ?? 'Check the live connection and admin permissions, then retry.',
        variant: 'error',
      });
      return;
    }
    if (summary.accepted.length > 0) {
      const savedToSupabase = summary.persistenceStatus === 'supabase';
      pushToast({
        title: savedToSupabase
          ? `${summary.accepted.length} observation(s) saved for verification`
          : `${summary.accepted.length} observation(s) staged in this session only`,
        description:
          summary.errors.length > 0
            ? `${summary.errors.length} row(s) rejected with validation errors.`
            : savedToSupabase
              ? 'Review and approve rows in the verification queue below.'
              : 'These rows are not saved to the live database. Sign in with the admin role to persist them.',
        variant: savedToSupabase ? 'info' : 'warning',
      });
    } else {
      pushToast({
        title: 'CSV import rejected',
        description: summary.errors[0]?.message ?? 'No valid rows found.',
        variant: 'error',
      });
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const node = observationNodes.find((n) => n.slug === manualGeoSlug);
    const src = DATA_SOURCES_CATALOG.find((s) => s.code === manualSourceCode);
    if (!node || !src) return;

    const res = await submitManualObservation({
      geoSlug: node.slug,
      geoName: node.name,
      sourceCode: src.code,
      sourceName: src.name,
      observationDate: manualDate,
      locationLevel: node.level,
      category: manualCategory,
      priceType: manualPriceType,
      areaBasis: manualAreaBasis,
      pricePerSqftInr: manualRate ? Number(manualRate) : null,
      monthlyRentPerSqftInr: manualRent ? Number(manualRent) : null,
      sampleCount: 1,
      confidence: manualConfidence,
      notes: manualNotes.trim(),
    });

    pushToast({
      title: res.ok ? 'Observation queued for approval' : 'Validation failed',
      description: res.message,
      variant: res.ok ? 'info' : 'error',
    });

    if (res.ok) {
      setManualRate('');
      setManualRent('');
      setManualNotes('');
    }
  };

  return (
    <div id="admin-import" className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Admin CSV Observation Importer</CardTitle>
              <CardDescription>
                Import source-backed observations for supported MMR areas, one source per file. Source type, units, future dates, and citations are checked before staging.
              </CardDescription>
            </div>
            <FileSpreadsheet className="h-4 w-4 text-positive" aria-hidden="true" />
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-panel-elevated px-3 py-1.5 text-xs font-medium text-text-primary cursor-pointer hover:bg-panel-hover">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload .csv</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>

              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadTemplate}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download blank CSV template
              </Button>
            </div>

            <div className="rounded-lg border border-info/25 bg-info/5 p-3 text-xs text-text-secondary space-y-1.5">
              <p className="font-semibold text-text-primary">What goes in this importer?</p>
              <p>One row per real observation, one source per file. Uploads are saved as pending review; they do not publish automatically.</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <p><strong className="text-text-primary">e-ASR benchmark:</strong> <code>government_reference</code> + <code>IGR_EASR</code>. Not a registered sale.</p>
                <p><strong className="text-text-primary">Registered sale:</strong> <code>transaction</code> + <code>LICENSED_PROVIDERS</code>. Requires an active data license.</p>
                <p><strong className="text-text-primary">Asking / rent:</strong> <code>asking</code> or <code>rental</code> + <code>OWNER_BUILDER_PORTAL</code> for verified platform submissions.</p>
                <p><strong className="text-text-primary">RBI / NHB index:</strong> use the HPI review queue, not this ₹/sq ft importer.</p>
                <p><strong className="text-text-primary">MahaRERA projects:</strong> use the project review queue; RERA registration is not a price observation.</p>
              </div>
              <details className="pt-1">
                <summary className="cursor-pointer font-medium text-info">CSV fields and geography</summary>
                <p className="mt-1.5">Use the exact date and locality slug shown by the live geography list; match its location level. Category: Residential / Commercial / Land. Area basis: carpet / built_up / super_built_up / plot_area. Enter rate in ₹ per sq ft and rent in ₹ per sq ft per month. If a source gives ₹/m², divide by 10.7639 and record the raw value and conversion in notes; do not enter a different unit as ₹/sq ft.</p>
                <p className="mt-1.5">The current market-observation model is locality based, not PIN-code based. A PIN code is not a uniform land-price zone; add a verified geography and supported source before importing PIN-level aggregates.</p>
                <p className="mt-1.5">Notes must identify the source report/table and date, with a page, record ID, or URL. The CSV template contains column names only; it contains no market data.</p>
              </details>
            </div>

            {observationLoadError ? (
              <ErrorState title="Live database unavailable" message={observationLoadError} onRetry={() => void reloadObservations()} />
            ) : adminQueueLoadError ? (
              <ErrorState title="Could not load live admin import data" message={adminQueueLoadError} onRetry={() => void reloadObservations()} />
            ) : persistenceMode !== 'supabase' ? (
              <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">Live Supabase admin access is required to import real records. Local/session-only staging is disabled.</p>
            ) : loadingObservations ? (
              <p role="status" className="text-xs text-text-muted">Loading live geography and verification queues…</p>
            ) : observationNodes.length === 0 ? (
              <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">No live geography records are available. Apply the geography migrations and seed records before importing.</p>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="csv-import-textarea" className="block text-xs font-medium text-text-secondary">
                CSV Content ({fileName})
              </label>
              <textarea
                id="csv-import-textarea"
                rows={6}
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  setLastSummary(null);
                }}
                placeholder="observation_date,geo_slug,location_level,property_category,price_type,area_basis,source_code,price_per_sqft_inr,monthly_rent_per_sqft_inr,sample_count,confidence,notes"
                className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-info"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-text-muted">
                Deduplicates geo_slug + date + category + price_type + area_basis + source
              </span>
              <Button variant="primary" size="sm" onClick={handleRunCsvImport} disabled={!csvText.trim() || !isLiveImportReady}>
                Validate &amp; Stage CSV
              </Button>
            </div>

            {lastSummary ? (
              <div className="rounded-lg border border-border bg-canvas/80 p-3 text-xs space-y-1.5">
                {isHeaderOnlyTemplate ? (
                  <p className="text-[11px] text-warning">This is only the blank header template. No rows were checked, imported, or written to the audit log. Fill in at least one real observation row, then validate.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={lastSummary.persistenceStatus === 'supabase' ? 'positive' : 'warning'}>
                      {lastSummary.persistenceStatus === 'supabase'
                        ? `${lastSummary.accepted.length} saved for review`
                        : lastSummary.persistenceStatus === 'failed'
                          ? `${lastSummary.accepted.length} not saved`
                          : 'Not imported'}
                    </Badge>
                    <Badge variant={lastSummary.errors.length > 0 ? 'negative' : 'neutral'}>
                      {lastSummary.errors.length} validation issue(s)
                    </Badge>
                    <Badge variant="neutral">{lastSummary.duplicateCount} duplicates</Badge>
                  </div>
                )}
                {lastSummary.persistenceError ? (
                  <p className="text-[11px] text-negative">Supabase save failed: {lastSummary.persistenceError}</p>
                ) : null}
                {!isHeaderOnlyTemplate && lastSummary.errors.slice(0, 4).map((err, i) => (
                  <p key={i} className="text-[11px] text-negative">
                    Row {err.rowNumber}: {err.message}
                  </p>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Manual Source-Backed Observation</CardTitle>
              <CardDescription>
                Stage a row for review. Add the exact report, deed reference, or public source URL; index-only RBI/NHB data belongs in the HPI queue.
              </CardDescription>
            </div>
            <Plus className="h-4 w-4 text-info" aria-hidden="true" />
          </CardHeader>

          <CardContent>
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Locality / Neighbourhood"
                  value={manualGeoSlug}
                  onChange={(e) => setManualGeoSlug(e.target.value)}
                  options={observationNodes.map((n) => ({ value: n.slug, label: n.name }))}
                  disabled={!isLiveImportReady || !manualGeoSlug}
                  hint="Options come from the live Supabase geography hierarchy."
                />
                <Select
                  label="Property Category"
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value as PropertyCategory)}
                  options={[
                    { value: 'Residential', label: 'Residential' },
                    { value: 'Commercial', label: 'Commercial' },
                    { value: 'Land', label: 'Land' },
                  ]}
                />
                <Select
                  label="Price Type (Separated)"
                  value={manualPriceType}
                  onChange={(e) => {
                    const nextType = e.target.value as Exclude<PriceType, 'synthetic_demo'>;
                    setManualPriceType(nextType);
                    const firstAllowedSource = DATA_SOURCES_CATALOG.find(
                      (source) => !getMarketObservationSourceError(source.code, nextType)
                    );
                    if (firstAllowedSource) setManualSourceCode(firstAllowedSource.code);
                  }}
                  options={[
                    { value: 'transaction', label: 'Registered Transaction' },
                    { value: 'asking', label: 'Asking Price' },
                    { value: 'rental', label: 'Rental Observation' },
                    { value: 'government_reference', label: 'Govt Reference (e-ASR)' },
                  ]}
                />
                <Select
                  label="Source Provenance"
                  value={manualSourceCode}
                  onChange={(e) => setManualSourceCode(e.target.value)}
                  options={DATA_SOURCES_CATALOG.filter(
                    (source) => !getMarketObservationSourceError(source.code, manualPriceType)
                  ).map((s) => ({ value: s.code, label: s.code }))}
                />
                <Select
                  label="Area Basis"
                  value={manualAreaBasis}
                  onChange={(e) => setManualAreaBasis(e.target.value as AreaBasis)}
                  options={[
                    { value: 'carpet', label: 'Carpet Area' },
                    { value: 'built_up', label: 'Built-up Area' },
                    { value: 'super_built_up', label: 'Super Built-up' },
                    { value: 'plot_area', label: 'Plot Area' },
                  ]}
                />
                <Input
                  label="Observation Date"
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                />
                <Input
                  label="Rate (₹ / sq ft)"
                  type="number"
                  min={1}
                  placeholder="Optional if rent provided"
                  value={manualRate}
                  onChange={(e) => setManualRate(e.target.value)}
                />
                <Input
                  label="Monthly Rent (₹ / sq ft)"
                  type="number"
                  min={1}
                  placeholder="Optional if capital rate provided"
                  value={manualRent}
                  onChange={(e) => setManualRent(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-observation-source-evidence" className="block text-xs font-medium text-text-secondary">
                  Source evidence / citation
                </label>
                <textarea
                  id="manual-observation-source-evidence"
                  required
                  minLength={12}
                  rows={2}
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Official report or table, date/page, and source URL"
                  className="w-full rounded-lg border border-border-strong bg-canvas p-2.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-info"
                />
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="w-44">
                  <Select
                    label="Confidence"
                    value={manualConfidence}
                    onChange={(e) => setManualConfidence(e.target.value as ConfidenceLevel)}
                    options={[
                      { value: 'High', label: 'High' },
                      { value: 'Medium', label: 'Medium' },
                      { value: 'Low', label: 'Low' },
                    ]}
                  />
                </div>
                <Button type="submit" variant="secondary" disabled={!isLiveImportReady || !manualGeoSlug}>
                  Queue Observation
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Verification Queue */}
      <Card id="admin-observation-review">
        <CardHeader>
          <div>
            <CardTitle>
              Observation Verification Queue (
              {adminQueueLoadError || observationLoadError ? '—' : pendingObservations.length} pending •{' '}
              {observationLoadError ? '—' : verifiedObservations.length} approved)
            </CardTitle>
            <CardDescription>
              Approved observations appear in the matching MMR/locality series when the selected geography, price type, category, and area basis match.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {observationLoadError ? (
            <ErrorState
              title="Live observation data could not be loaded"
              message={observationLoadError}
              onRetry={() => void reloadObservations()}
            />
          ) : null}
          {!observationLoadError && adminQueueLoadError ? (
            <ErrorState
              title="Admin review queue is unavailable"
              message={`Supabase returned an error while loading pending observations or their audit metadata: ${adminQueueLoadError}. The queue is not being treated as empty.`}
              onRetry={() => void reloadObservations()}
            />
          ) : null}
          {!observationLoadError && !adminQueueLoadError && loadingObservations ? (
            <p role="status" className="text-xs text-text-secondary">Loading live observation records…</p>
          ) : null}
          {!observationLoadError && !adminQueueLoadError && !loadingObservations && pendingObservations.length === 0 ? (
            <p className="text-xs text-text-muted">
              No pending observations in queue. Stage rows using the CSV Importer or Manual Entry form above.
            </p>
          ) : null}
          {!observationLoadError && !adminQueueLoadError && !loadingObservations && pendingObservations.length > 0 ? (
            <div className="space-y-2">
              {pendingObservations.map((obs) => (
                <div
                  key={obs.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-text-primary">{obs.geoName}</span>
                      <Badge variant="info">{obs.category}</Badge>
                      <Badge variant="neutral">{PRICE_TYPE_LABELS[obs.priceType]}</Badge>
                      <Badge variant="warning">Pending Review</Badge>
                    </div>
                    <p className="text-[11px] text-text-muted">
                      {obs.observationDate} • Source: {obs.sourceCode} • Basis: {obs.areaBasis} •{' '}
                      {obs.pricePerSqftInr ? `${formatInr(obs.pricePerSqftInr)}/sq ft` : ''}{' '}
                      {obs.monthlyRentPerSqftInr ? `Rent ${formatInr(obs.monthlyRentPerSqftInr)}/sq ft` : ''}
                    </p>
                    {obs.notes ? (
                      <p className="max-w-3xl break-words text-[11px] text-text-secondary">
                        Evidence: {obs.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="primary"
                      loading={reviewingObservationId === obs.id}
                      disabled={reviewingObservationId !== null}
                      onClick={() => {
                        setReviewingObservationId(obs.id);
                        void approveObservation(obs.id).then((result) => {
                          pushToast({
                            title: result.ok ? 'Observation approved' : 'Could not approve observation',
                            description: result.message,
                            variant: result.ok ? 'success' : 'error',
                          });
                        }).finally(() => setReviewingObservationId(null));
                      }}
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={reviewingObservationId === obs.id}
                      disabled={reviewingObservationId !== null}
                      onClick={() => {
                        setReviewingObservationId(obs.id);
                        void rejectObservation(obs.id).then((result) => {
                          pushToast({
                            title: result.ok ? 'Observation rejected' : 'Could not reject observation',
                            description: result.message,
                            variant: result.ok ? 'info' : 'error',
                          });
                        }).finally(() => setReviewingObservationId(null));
                      }}
                      leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {importJobs.length > 0 ? (
            <div className="mt-4 pt-3 border-t border-border space-y-1">
              <p className="text-[11px] font-semibold text-text-secondary">Recent Import Activity</p>
              {importJobs.slice(0, 3).map((job) => (
                <div key={job.id} className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
                  <Badge variant="positive">Supabase audit</Badge>
                  <span>{job.importedAt} — {job.fileName}: {job.acceptedCount}/{job.totalRows} accepted,{' '}
                    {job.rejectedCount} issues ({job.duplicateCount} duplicates)</span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
