import type { LocalityProfile, LocalitySegmentSnapshot, MarketIndexSummary, PropertyCategory, RentalYieldRow } from '@/types/market';
import type { DataEnvelope } from '@/types/ui';
import { KURLA_GEO_HIERARCHY } from './kurlaData';

const EMPTY_SEGMENT = (category: PropertyCategory): LocalitySegmentSnapshot => ({
  category,
  seriesCode: '',
  priceType: 'transaction',
  areaBasis: category === 'Land' ? 'plot_area' : 'carpet',
  indexValue: null,
  change1YPct: null,
  medianRatePerSqftInr: null,
  grossRentalYieldPct: null,
  observationCount: 0,
  observationPeriod: 'No approved observations',
  confidence: 'Insufficient',
  signal: 'Insufficient data',
  sourceName: 'No approved live source data',
  isSyntheticDemo: false,
});

const LOCALITY_DIRECTORY: LocalityProfile[] = KURLA_GEO_HIERARCHY
  .filter((node) => node.level === 'sub_locality')
  .map((node) => ({
    slug: node.slug,
    name: node.name,
    region: 'Mumbai',
    coordinates: node.coordinates,
    overview: node.overview,
    infrastructureDrivers: [],
    riskIndicators: [],
    segments: {
      Residential: EMPTY_SEGMENT('Residential'),
      Commercial: EMPTY_SEGMENT('Commercial'),
      Land: EMPTY_SEGMENT('Land'),
    },
    isSyntheticDemo: false,
  }));

function envelope<T>(data: T): DataEnvelope<T> {
  return {
    data,
    mode: 'unconfigured',
    isSyntheticDemo: false,
    disclaimer: 'Only admin-approved live database observations can produce market statistics.',
    fetchedAt: new Date().toISOString(),
  };
}

export function getMarketIndices(): DataEnvelope<MarketIndexSummary[]> {
  return envelope([]);
}

export function getLocalityProfiles(): DataEnvelope<LocalityProfile[]> {
  return envelope(LOCALITY_DIRECTORY);
}

export function getLocalityBySlug(slug: string | undefined): DataEnvelope<LocalityProfile | null> {
  return envelope(LOCALITY_DIRECTORY.find((locality) => locality.slug === slug) ?? null);
}

export function getRentalYieldComparisons(): DataEnvelope<RentalYieldRow[]> {
  return envelope([]);
}
