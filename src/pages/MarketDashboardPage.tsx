import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Database, MapPinned } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { MMR_URBAN_LOCAL_BODIES } from '@/services/mmrCoverage';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, SectionHeader, StatTile } from '@/components/common';
import { RbiHpiPanel } from '@/components/market/RbiHpiPanel';

export function MarketDashboardPage() {
  const { verifiedObservations, loadingObservations, persistenceMode } = useMarketObservations();
  const countsByArea = new Map<string, number>();
  for (const observation of verifiedObservations) {
    countsByArea.set(observation.geoSlug, (countsByArea.get(observation.geoSlug) ?? 0) + 1);
  }
  const coveredAreaCount = MMR_URBAN_LOCAL_BODIES.filter((place) => countsByArea.has(place.slug)).length;
  const latestObservations = [...verifiedObservations]
    .sort((a, b) => b.observationDate.localeCompare(a.observationDate))
    .slice(0, 8);
  const connectionLabel = loadingObservations
    ? 'Checking'
    : persistenceMode === 'supabase'
      ? 'Connected'
      : 'Local only';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="MMR Real Estate Market"
        subtitle="Verified observations and coverage across the Mumbai Metropolitan Region. Kurla remains the current data pilot."
        actions={
          <Link to="/market-overview">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}>
              Kurla comparison
            </Button>
          </Link>
        }
      />

      <section aria-label="Live data coverage" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile
          label="Verified observations"
          value={loadingObservations ? '…' : String(verifiedObservations.length)}
          badgeText={persistenceMode === 'supabase' ? 'LIVE' : 'LOCAL'}
          badgeVariant={persistenceMode === 'supabase' ? 'positive' : 'neutral'}
          meta="Approved, non-synthetic records"
          icon={<Database className="h-3.5 w-3.5 text-info" aria-hidden="true" />}
        />
        <StatTile
          label="MMR urban jurisdictions"
          value={String(MMR_URBAN_LOCAL_BODIES.length)}
          badgeText="DIRECTORY"
          badgeVariant="info"
          meta="Municipal bodies; village coverage is separate"
          icon={<Building2 className="h-3.5 w-3.5 text-positive" aria-hidden="true" />}
        />
        <StatTile
          label="Areas with verified observations"
          value={loadingObservations ? '…' : `${coveredAreaCount} / ${MMR_URBAN_LOCAL_BODIES.length}`}
          badgeText={connectionLabel}
          badgeVariant={persistenceMode === 'supabase' ? 'positive' : 'neutral'}
          meta="Coverage counts use saved live observations"
          icon={<MapPinned className="h-3.5 w-3.5 text-warning" aria-hidden="true" />}
        />
      </section>

      <RbiHpiPanel />

      <details id="mmr-coverage" className="rounded-xl border border-border bg-panel/80 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-text-primary">
          MMR area directory ({MMR_URBAN_LOCAL_BODIES.length} urban local bodies)
        </summary>
        <p className="mt-2 text-xs text-text-secondary">
          Names follow MMRDA&apos;s published municipal list. A place appears here before its market data is available; village-level coverage is not included in this directory.
        </p>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {MMR_URBAN_LOCAL_BODIES.map((place) => {
            const count = countsByArea.get(place.slug) ?? 0;
            return (
              <div key={place.slug} className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-canvas/70 px-3 py-2">
                <div>
                  <div className="text-xs font-medium text-text-primary">{place.name}</div>
                  <div className="text-[10px] text-text-muted">{place.kind}</div>
                </div>
                <Badge variant={count > 0 ? 'positive' : 'insufficient'}>
                  {count > 0 ? `${count} records` : 'No live data'}
                </Badge>
              </div>
            );
          })}
        </div>
      </details>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Latest verified observations</CardTitle>
            <CardDescription>Only approved, non-synthetic Supabase observations are shown.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {loadingObservations ? (
            <p className="text-sm text-text-secondary">Loading observations…</p>
          ) : latestObservations.length === 0 ? (
            <div className="rounded-lg border border-border bg-canvas/70 px-4 py-5">
              <p className="text-sm font-medium text-text-primary">No verified live observations yet</p>
              <p className="mt-1 text-xs text-text-secondary">
                Supabase is connected, but no approved price rows exist yet. Add source-backed observations through the admin review queue. Until then LANDX cannot show a reliable current rate or price outlook.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {latestObservations.map((observation) => (
                <div key={observation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas/70 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-text-primary">
                      {observation.geoName} · {observation.category}
                    </p>
                    <p className="text-[11px] text-text-muted">
                      {observation.observationDate} · {observation.sourceName} · {observation.confidence} confidence
                    </p>
                  </div>
                  <p className="text-xs font-medium text-text-primary tabular-nums-strict">
                    {observation.pricePerSqftInr !== null
                      ? `${formatInr(observation.pricePerSqftInr)}/sq ft`
                      : observation.monthlyRentPerSqftInr !== null
                        ? `${formatInr(observation.monthlyRentPerSqftInr)}/sq ft/month`
                        : 'No rate'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
