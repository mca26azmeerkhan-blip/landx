import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  ChevronRight,
  MapPin,
  TrainFront,
} from 'lucide-react';
import {
  formatAreaBasis,
  formatInr,
  formatSignedPercent,
} from '@/lib/formatters';
import { PRICE_TYPE_LABELS } from '@/lib/marketGuards';
import { buildSegregatedSeries, computeGrossRentalYieldPct } from '@/lib/timeSeries';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/hooks/useAuth';
import { fetchPublishedPropertiesFromDb } from '@/services/marketplaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyListing } from '@/types/property';
import {
  KURLA_CONNECTIVITY_POIS,
  KURLA_GEO_HIERARCHY,
  KURLA_VERIFIED_ROADS,
} from '@/services/kurlaData';
import { getLocalityBySlug, getLocalityProfiles } from '@/services/marketService';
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
  EmptyState,
  SectionHeader,
  Select,
  StatTile,
} from '@/components/common';
import { ComparisonHistoryChart } from '@/components/charts/ComparisonHistoryChart';
import { ProjectDirectoryPanel } from '@/components/marketplace/ProjectDirectoryPanel';
import { PropertyCard } from '@/components/marketplace/PropertyCard';

export function LocalityIntelligencePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: allLocalities } = getLocalityProfiles();
  const { data: locality } = getLocalityBySlug(slug ?? 'kurla-east');
  const { watchlistLocalitySlugs, toggleWatchLocality } = useWorkspaceSession();
  const { verifiedObservations } = useMarketObservations();
  const { isConfigured } = useAuth();
  const { pushToast } = useToast();

  const [category, setCategory] = useState<PropertyCategory>('Residential');
  const [priceType, setPriceType] = useState<PriceType>('transaction');
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('5Y');
  const [localityListings, setLocalityListings] = useState<PropertyListing[]>([]);
  const localitySlug = locality?.slug;

  const isKurlaPilot =
    locality?.slug === 'kurla-east' || locality?.slug === 'kurla-west';

  const activePriceType = priceType;

  useEffect(() => {
    let active = true;
    if (!isConfigured || !localitySlug) {
      setLocalityListings([]);
      return () => { active = false; };
    }
    void fetchPublishedPropertiesFromDb({ ...DEFAULT_PROPERTY_FILTERS, localitySlug })
      .then((result) => {
        if (active) setLocalityListings(result.ok ? result.listings : []);
      })
      .catch(() => {
        if (active) setLocalityListings([]);
      });
    return () => { active = false; };
  }, [isConfigured, localitySlug]);

  const capitalSeries = useMemo(() => {
    if (!locality) return null;
    return buildSegregatedSeries(verifiedObservations, {
      geoSlug: locality.slug,
      geoName: locality.name,
      category,
      priceType: activePriceType,
      metric: 'price',
      timeRange,
      allowSyntheticShowcase: false,
    });
  }, [activePriceType, category, locality, timeRange, verifiedObservations]);

  const rentalSeries = useMemo(() => {
    if (!locality) return null;
    const rentType: PriceType = 'rental';
    return buildSegregatedSeries(verifiedObservations, {
      geoSlug: locality.slug,
      geoName: locality.name,
      category,
      priceType: rentType,
      metric: 'rent',
      timeRange,
      allowSyntheticShowcase: false,
    });
  }, [category, locality, timeRange, verifiedObservations]);

  if (!locality) {
    return (
      <div className="space-y-4">
        <SectionHeader title="Locality Intelligence" />
        <EmptyState
          title="Locality not found"
          description={`No locality profile matched "${slug}". Choose Kurla East, Kurla West, or another supported MMR locality.`}
          action={
            <Link to="/localities/kurla-east">
              <Button variant="primary">Open Kurla East Profile</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const neighbourhoods = KURLA_GEO_HIERARCHY.filter(
    (n) => n.parentSlug === locality.slug && n.level === 'neighbourhood'
  );
  const roads = KURLA_VERIFIED_ROADS.filter((r) => r.subLocalitySlug === locality.slug);
  const pois = KURLA_CONNECTIVITY_POIS.filter((p) => p.subLocalitySlug === locality.slug);
  const grossYieldPct = computeGrossRentalYieldPct(
    rentalSeries?.latestValue ?? null,
    capitalSeries?.latestValue ?? null
  );
  const capitalMove = formatSignedPercent(capitalSeries?.periodChangePct);
  const isWatched = watchlistLocalitySlugs.includes(locality.slug);

  const handleWatchToggle = () => {
    const added = toggleWatchLocality(locality.slug);
    pushToast({
      title: added ? `Watching ${locality.name}` : `Removed ${locality.name} from watchlist`,
      description: 'Session watchlist state only until Supabase Auth persistence activates.',
      variant: 'info',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${locality.name} — Locality Intelligence`}
        subtitle={`${locality.region} • Verified Coordinates (${locality.coordinates.lat.toFixed(4)}° N, ${locality.coordinates.lng.toFixed(4)}° E)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-52">
              <Select
                aria-label="Switch locality"
                value={locality.slug}
                onChange={(e) => navigate(`/localities/${e.target.value}`)}
                options={allLocalities.map((loc) => ({
                  value: loc.slug,
                  label: `${loc.name} (${loc.region})`,
                }))}
              />
            </div>
            <Button
              variant={isWatched ? 'primary' : 'outline'}
              size="sm"
              onClick={handleWatchToggle}
              leftIcon={<Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {isWatched ? 'Watching' : 'Watch'}
            </Button>
          </div>
        }
      />

      {/* Breadcrumbs */}
      <nav aria-label="Locality hierarchy breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-text-secondary rounded-lg border border-border bg-panel px-3.5 py-2">
        <Link to="/market-overview" className="hover:text-text-primary">MMR</Link>
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <span>{locality.region}</span>
        {isKurlaPilot ? (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
            <span>BMC L Ward</span>
            <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
            <Link to="/market-overview" className="hover:text-text-primary">Kurla</Link>
          </>
        ) : null}
        <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
        <span className="text-text-primary font-semibold">{locality.name}</span>
      </nav>


      {/* Segment & Price Type Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border border-border bg-panel p-1 gap-1"
          role="tablist"
          aria-label="Locality segment tabs"
        >
          {(['Residential', 'Commercial', 'Land'] as PropertyCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-positive text-[#071310] font-semibold'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56">
            <Select
              aria-label="Price type filter"
              value={activePriceType}
              onChange={(e) => setPriceType(e.target.value as PriceType)}
              options={[
                { value: 'transaction', label: 'Registered Transaction' },
                { value: 'asking', label: 'Asking Price' },
                { value: 'government_reference', label: 'Govt Reference (e-ASR)' },
              ]}
            />
          </div>
          <Badge variant="neutral">
            Area Basis: {formatAreaBasis(category === 'Land' ? 'plot_area' : 'carpet')}
          </Badge>
        </div>
      </div>

      {/* Key Metric Tiles (honest Insufficient Data handling) */}
      {!capitalSeries || capitalSeries.latestValue === null ? (
        <EmptyState
          compact
          icon={<AlertCircle className="h-5 w-5 text-warning" aria-hidden="true" />}
          title={`Insufficient ${category} data for ${locality.name}`}
          description={`No approved ${PRICE_TYPE_LABELS[activePriceType]} observations exist for ${locality.name} (${category}). LANDX refuses to fabricate prices. Stage source-backed observations through Admin CSV Import.`}
          action={
            <div className="flex flex-wrap gap-2">
              <Link to="/admin">
                <Button size="sm" variant="outline">Import CSV Data</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatTile
            label={`${category} Rate (${PRICE_TYPE_LABELS[activePriceType]})`}
            value={`${formatInr(capitalSeries.latestValue)}/sq ft`}
            deltaText={capitalMove.text}
            direction={capitalMove.direction}
            badgeText="VERIFIED"
            badgeVariant="positive"
            meta={`Latest date: ${capitalSeries.points[capitalSeries.points.length - 1]?.time}`}
          />
          <StatTile
            label="Rental Rate Observation"
            value={
              rentalSeries?.latestValue
                ? `${formatInr(rentalSeries.latestValue)}/sq ft/mo`
                : 'Insufficient Data'
            }
            badgeText={rentalSeries?.latestValue ? 'RENTAL' : 'N/A'}
            badgeVariant={rentalSeries?.latestValue ? 'info' : 'insufficient'}
            meta="Strictly isolated rental observation series"
          />
          <StatTile
            label="Calculated Gross Yield"
            value={grossYieldPct !== null ? `${grossYieldPct.toFixed(2)}%` : 'Insufficient Data'}
            badgeText={grossYieldPct !== null ? 'COMPUTED' : 'N/A'}
            badgeVariant={grossYieldPct !== null ? 'positive' : 'insufficient'}
            meta="Computed only when matching rent & price exist"
          />
          <StatTile
            label="Sample Observations & Activity"
            value={`${capitalSeries.points.reduce((sum, p) => sum + p.sampleCount, 0)} records`}
            badgeText="OBSERVED"
            badgeVariant="neutral"
            meta={`Over ${capitalSeries.points.length} reported period(s)`}
          />
        </div>
      )}

      {/* Historical Graphs */}
      {capitalSeries ? (
        <ComparisonHistoryChart
          title={`${locality.name} — ${category} Historical Trend`}
          subtitle={`Series isolated to ${PRICE_TYPE_LABELS[activePriceType]} • Last updated ${capitalSeries.points[capitalSeries.points.length - 1]?.time ?? 'No verified date'}`}
          seriesList={[capitalSeries]}
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          metricUnit="price"
        />
      ) : null}

      {/* Location Overview, Neighbourhoods, Roads, Transit & Risks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Overview &amp; Neighbourhoods</CardTitle>
            <MapPin className="h-4 w-4 text-positive" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-text-secondary">
            <p className="leading-relaxed">{locality.overview}</p>
            {neighbourhoods.length > 0 ? (
              <div className="space-y-1.5 pt-2 border-t border-border">
                <p className="font-semibold text-text-primary">Verified Neighbourhoods</p>
                {neighbourhoods.map((n) => (
                  <div key={n.slug} className="rounded border border-border bg-canvas/70 px-2.5 py-2">
                    <p className="font-medium text-text-primary">{n.name}</p>
                    <p className="text-[11px] text-text-muted">{n.overview}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Infrastructure, Roads &amp; Nearby Facilities</CardTitle>
            <TrainFront className="h-4 w-4 text-info" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-text-secondary">
            <ul className="space-y-1.5">
              {locality.infrastructureDrivers.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
            {roads.length > 0 ? (
              <div className="pt-2 border-t border-border space-y-1">
                <p className="font-semibold text-text-primary">Key Verified Roads</p>
                {roads.map((r) => (
                  <p key={r.slug} className="text-[11px]">
                    • {r.name} ({r.classification})
                  </p>
                ))}
              </div>
            ) : null}
            {pois.length > 0 ? (
              <div className="pt-2 border-t border-border space-y-1">
                <p className="font-semibold text-text-primary">Transit &amp; Civic Facilities</p>
                {pois.map((poi) => (
                  <p key={poi.id} className="text-[11px]">
                    • {poi.name} — {poi.category}
                  </p>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data Provenance &amp; Risk Indicators</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-text-secondary">
            <div className="rounded border border-border bg-canvas/70 p-2.5 space-y-1">
              <p className="font-semibold text-text-primary">Source &amp; Confidence</p>
              <p>
                {capitalSeries?.points[capitalSeries.points.length - 1]?.sourceName ??
                  'No genuine observations imported yet'}
              </p>
            </div>
            <ul className="space-y-1.5">
              {locality.riskIndicators.map((risk) => (
                <li key={risk} className="flex items-start gap-2">
                  <AlertCircle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{risk}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Building & Project Directory (filtered when Kurla East / Kurla West) */}
      {isKurlaPilot ? (
        <ProjectDirectoryPanel
          defaultSubLocality={locality.slug as 'kurla-east' | 'kurla-west'}
        />
      ) : null}

      {/* Available Listings in Locality */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Property Listings in {locality.name}</CardTitle>
            <CardDescription>
              `Approved live database listings for ${locality.name}.`
            </CardDescription>
          </div>
          <Link to="/marketplace" className="text-xs font-medium text-info hover:underline">
            All Marketplace Listings →
          </Link>
        </CardHeader>
        <CardContent>
          {localityListings.length === 0 ? (
            <EmptyState
              compact
              title={`No live listings published for ${locality.name}`}
              description="No Admin-approved live listings have been published for this locality yet."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {localityListings.map((item) => (
                <PropertyCard key={item.id} property={item} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
