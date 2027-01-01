import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, GitCompare, MapPin, ShieldCheck } from 'lucide-react';
import { formatInr, formatSignedPercent } from '@/lib/formatters';
import { PRICE_TYPE_LABELS } from '@/lib/marketGuards';
import { buildSegregatedSeries } from '@/lib/timeSeries';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import { KURLA_GEO_HIERARCHY, KURLA_VERIFIED_ROADS } from '@/services/kurlaData';
import type { PriceType, PropertyCategory } from '@/types/market';
import type { TimeRangeKey } from '@/types/kurla';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  SectionHeader,
  Select,
  type DataTableColumn,
} from '@/components/common';
import { ComparisonHistoryChart } from '@/components/charts/ComparisonHistoryChart';
import { ProjectDirectoryPanel } from '@/components/marketplace/ProjectDirectoryPanel';

export function MarketOverviewPage() {
  const {
    verifiedObservations,
    persistenceMode,
    observationLoadError,
  } = useMarketObservations();

  const [hierarchySearch, setHierarchySearch] = useState('');
  const [category, setCategory] = useState<PropertyCategory>('Residential');
  const [priceType, setPriceType] = useState<PriceType>('transaction');
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('5Y');
  const activeMetric: 'price' | 'rent' = priceType === 'rental' ? 'rent' : 'price';

  // The public market comparison uses only verified live Supabase observations.
  const activePriceType = priceType;
  const activePool = verifiedObservations;

  const kurlaEastSeries = useMemo(
    () =>
      buildSegregatedSeries(activePool, {
        geoSlug: 'kurla-east',
        geoName: 'Kurla East',
        category,
        priceType: activePriceType,
        metric: activeMetric,
        timeRange,
        allowSyntheticShowcase: false,
      }),
    [activePool, activePriceType, activeMetric, category, timeRange]
  );

  const kurlaWestSeries = useMemo(
    () =>
      buildSegregatedSeries(activePool, {
        geoSlug: 'kurla-west',
        geoName: 'Kurla West',
        category,
        priceType: activePriceType,
        metric: activeMetric,
        timeRange,
        allowSyntheticShowcase: false,
      }),
    [activePool, activePriceType, activeMetric, category, timeRange]
  );

  const filteredGeoNodes = useMemo(() => {
    const q = hierarchySearch.trim().toLowerCase();
    return KURLA_GEO_HIERARCHY.filter((node) => {
      if (!q) return true;
      return (
        node.name.toLowerCase().includes(q) ||
        node.level.toLowerCase().includes(q) ||
        node.overview.toLowerCase().includes(q)
      );
    });
  }, [hierarchySearch]);

  const comparisonRows = [
    {
      division: 'Kurla East',
      slug: 'kurla-east',
      series: kurlaEastSeries,
      neighbourhoods: 'Nehru Nagar, Kamgar Nagar, Qureshi Nagar, Tilak Nagar border',
    },
    {
      division: 'Kurla West',
      slug: 'kurla-west',
      series: kurlaWestSeries,
      neighbourhoods: 'Bail Bazar, Kalina / Vidyanagari Border, Kirol / Vidyavihar West',
    },
  ];

  const comparisonColumns: DataTableColumn<(typeof comparisonRows)[number]>[] = [
    {
      key: 'division',
      header: 'Sub-Locality',
      render: (r) => (
        <Link to={`/localities/${r.slug}`} className="font-semibold text-text-primary hover:text-positive">
          <div>{r.division}</div>
          <div className="text-[11px] font-normal text-text-muted">{r.neighbourhoods}</div>
        </Link>
      ),
    },
    {
      key: 'latest',
      header: activeMetric === 'rent' ? `Latest Rent (${category})` : `Latest Rate (${category})`,
      align: 'right',
      numeric: true,
      render: (r) =>
        r.series.latestValue !== null ? (
          <span>
            {formatInr(r.series.latestValue)}/sq ft{activeMetric === 'rent' ? '/mo' : ''}
          </span>
        ) : (
          <Badge variant="insufficient">Insufficient Data</Badge>
        ),
    },
    {
      key: 'move',
      header: `${timeRange} Change`,
      align: 'right',
      numeric: true,
      render: (r) => {
        const move = formatSignedPercent(r.series.periodChangePct);
        if (r.series.periodChangePct === null) return <span className="text-text-muted">—</span>;
        return (
          <Badge variant={move.direction === 'positive' ? 'positive' : move.direction === 'negative' ? 'negative' : 'neutral'}>
            {move.text}
          </Badge>
        );
      },
    },
    {
      key: 'type',
      header: 'Price Type & Mode',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <Badge variant="info">{PRICE_TYPE_LABELS[r.series.priceType]}</Badge>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Profile',
      align: 'right',
      render: (r) => (
        <Link to={`/localities/${r.slug}`} className="text-xs font-medium text-info hover:underline">
          Open Profile →
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Market Overview — Kurla Pilot & MMR"
        subtitle="Searchable Mumbai → BMC L Ward → Kurla East & Kurla West geographical hierarchy, segregated historical comparisons, and project directory."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin">
              <Button size="sm" variant="secondary">
                Admin data pipeline
              </Button>
            </Link>
          </div>
        }
      />

      {/* Breadcrumb Strip */}
      <nav aria-label="Geographical hierarchy breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-text-secondary rounded-lg border border-border bg-panel px-3.5 py-2">
        <span>MMR</span>
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <span>Mumbai</span>
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <span>BMC L Ward</span>
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <span className="text-text-primary font-medium">Kurla</span>
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <Link to="/localities/kurla-east" className="text-positive hover:underline font-medium">
          Kurla East
        </Link>
        <span className="text-text-muted">/</span>
        <Link to="/localities/kurla-west" className="text-info hover:underline font-medium">
          Kurla West
        </Link>
      </nav>

        <Card className="border-info/35 bg-info/10">
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-info shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-text-primary">
                  Live market observations ({observationLoadError ? 'unavailable' : verifiedObservations.length})
                </p>
                <p className="text-text-secondary">
                  {observationLoadError
                    ? 'The live market query failed. Check the Supabase connection before treating the graph as empty.'
                    : verifiedObservations.length === 0
                      ? 'Supabase is connected, but there are no approved price observations yet. Admin login does not create data; submit source-backed observations for review. Builder listings and city indexes are separate datasets.'
                      : 'Only approved source-backed rows appear in these price charts. Builder asking prices and city indexes are kept separate.'}
                </p>
              </div>
            </div>
            <Badge variant={observationLoadError ? 'warning' : persistenceMode === 'supabase' ? 'positive' : 'warning'}>
              {observationLoadError ? 'Query Error' : persistenceMode === 'supabase' ? 'Live Supabase' : 'Database Unavailable'}
            </Badge>
          </CardContent>
        </Card>

      {/* Historical Kurla East vs Kurla West Comparison Controls & Chart */}
      <Card>
        <CardHeader>
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Kurla East vs Kurla West Filter Controls</CardTitle>
              <GitCompare className="h-4 w-4 text-positive" aria-hidden="true" />
            </div>
            <CardDescription>
              Keep registered transactions, asking prices, rental observations, and government reference values strictly separated.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Property Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as PropertyCategory)}
              options={[
                { value: 'Residential', label: 'Residential (Carpet Area)' },
                { value: 'Commercial', label: 'Commercial (Carpet Area)' },
                { value: 'Land', label: 'Land (Plot Area)' },
              ]}
            />
            <Select
              label="Price / Observation Type"
              value={activePriceType}
              onChange={(e) => setPriceType(e.target.value as PriceType)}
              options={[
                { value: 'transaction', label: 'Registered Transaction' },
                { value: 'asking', label: 'Asking Price' },
                { value: 'rental', label: 'Rental Observation' },
                { value: 'government_reference', label: 'Govt Reference (e-ASR)' },
              ]}
            />
            <Select
              label="Chart Metric"
              value={activeMetric}
              disabled
              options={[
                { value: 'price', label: 'Capital Rate (₹ / sq ft)' },
                { value: 'rent', label: 'Monthly Rent (₹ / sq ft / mo)' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <ComparisonHistoryChart
        title={`Kurla East vs Kurla West — ${category} (${activeMetric === 'rent' ? 'Rental' : PRICE_TYPE_LABELS[activePriceType]})`}
        subtitle="Compare historical movements across 1Y, 3Y, 5Y, or MAX available observation periods."
        seriesList={[kurlaEastSeries, kurlaWestSeries]}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        metricUnit={activeMetric}
        emptyDescription={observationLoadError
          ? 'The live market-observation query failed. Retry the database connection; this is not an empty-data result.'
          : verifiedObservations.length === 0
            ? 'There are 0 approved real price observations in Supabase. Submit a source-backed CSV in the Admin data pipeline and approve each row. Project listings and RBI/NHB index points do not belong in this transaction chart.'
            : 'The database has approved observations, but none match this Kurla area, category, observation type, measure, and time range. Change the filters or add evidence-backed records for this segment.'}
      />

      <DataTable
        columns={comparisonColumns}
        data={comparisonRows}
        rowKey={(r) => r.slug}
        caption="Kurla East vs Kurla West summary"
      />

      {/* Searchable Geographical Hierarchy */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Searchable Geographical Hierarchy &amp; Verified Streets</CardTitle>
            <CardDescription>
              MMR → Mumbai → BMC L Ward → Kurla → Kurla East / Kurla West → Verified Neighbourhoods &amp; Arterials.
            </CardDescription>
          </div>
          <div className="w-full sm:w-64">
            <Input
              aria-label="Filter Kurla hierarchy"
              placeholder="Search Nehru Nagar, LBS Marg, Bail Bazar…"
              value={hierarchySearch}
              onChange={(e) => setHierarchySearch(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredGeoNodes.map((node) => {
              const targetRoute =
                node.slug === 'kurla-east' || node.parentSlug === 'kurla-east'
                  ? '/localities/kurla-east'
                  : node.slug === 'kurla-west' || node.parentSlug === 'kurla-west'
                    ? '/localities/kurla-west'
                    : '/map';

              return (
                <Link
                  key={node.slug}
                  to={targetRoute}
                  className="rounded-lg border border-border bg-canvas/70 p-3.5 hover:border-border-strong transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-positive shrink-0" aria-hidden="true" />
                      {node.name}
                    </span>
                    <Badge variant="neutral">{node.level.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-[11px] text-text-secondary line-clamp-2">{node.overview}</p>
                  <p className="text-[10px] text-text-muted">
                    Source: {node.sourceAttribution} • ({node.coordinates.lat.toFixed(4)},{' '}
                    {node.coordinates.lng.toFixed(4)})
                  </p>
                </Link>
              );
            })}
          </div>

          <div className="pt-2 border-t border-border">
            <p className="text-xs font-semibold text-text-primary mb-2">
              Verified Arterial &amp; Connector Roads (Kurla Pilot)
            </p>
            <div className="flex flex-wrap gap-2">
              {KURLA_VERIFIED_ROADS.map((road) => (
                <Badge key={road.slug} variant="info">
                  {road.name} ({road.subLocalitySlug === 'kurla-east' ? 'East' : 'West'})
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Building & Project Directory */}
      <ProjectDirectoryPanel />

      {/* Data Provenance Summary */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Researched Data Source Provenance &amp; Confidence Matrix</CardTitle>
            <CardDescription>
              Full licensing, API availability, and limitations audit (inspect or import CSV via Admin Dashboard).
            </CardDescription>
          </div>
          <Link to="/admin">
            <Button size="sm" variant="outline">
              Open Admin Importer
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {DATA_SOURCES_CATALOG.slice(0, 6).map((src) => (
              <div
                key={src.code}
                className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">{src.name}</span>
                  <Badge variant={src.integrationStatus === 'Manual CSV Ready' ? 'positive' : 'neutral'}>
                    {src.integrationStatus}
                  </Badge>
                </div>
                <p className="text-[11px] text-text-secondary">{src.availableData}</p>
                <p className="text-[10px] text-text-muted">Limitation: {src.limitations}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
