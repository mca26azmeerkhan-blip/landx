import type { AreaBasis, ConfidenceLevel, PriceType, PropertyCategory } from './market';
import type { VerificationStatus } from './property';

export type LocationLevel =
  | 'mmr'
  | 'city'
  | 'administrative_area'
  | 'locality'
  | 'sub_locality'
  | 'neighbourhood'
  | 'road'
  | 'building_project'
  | 'parcel';

export interface ObservationGeoOption {
  slug: string;
  name: string;
  level: LocationLevel;
}

export type TimeRangeKey = '1Y' | '3Y' | '5Y' | 'MAX';

export interface GeoHierarchyNode {
  slug: string;
  parentSlug: string | null;
  name: string;
  level: LocationLevel;
  wardCode: string | null;
  coordinates: {
    lat: number;
    lng: number;
  };
  overview: string;
  sourceAttribution: string;
  isBoundaryVerified: boolean;
  /** Optional approximate GeoJSON ring solely for verified public corridor visualization */
  corridorBounds?: Array<[number, number]>;
}

export interface VerifiedRoadRecord {
  slug: string;
  name: string;
  subLocalitySlug: 'kurla-east' | 'kurla-west' | 'kurla';
  classification: string;
  approxCoords: { lat: number; lng: number };
  sourceAttribution: string;
}

export interface ConnectivityPoiRecord {
  id: string;
  name: string;
  subLocalitySlug: 'kurla-east' | 'kurla-west' | 'kurla';
  category: 'Rail Transit' | 'Road Corridor' | 'Civic / Admin' | 'Commercial Hub' | 'Hospital / Campus';
  approxCoords: { lat: number; lng: number };
  notes: string;
  sourceAttribution: string;
}

export interface BuildingProjectRecord {
  id: string;
  slug: string;
  name: string;
  subLocalitySlug: 'kurla-east' | 'kurla-west';
  neighbourhoodName: string;
  roadName: string;
  developerName: string | null;
  category: PropertyCategory;
  reraNumber: string | null;
  reraPortalUrl: string;
  verificationStatus: VerificationStatus;
  verificationEvidenceNote: string;
  approxCoords: { lat: number; lng: number };
  specs: {
    developmentType: string;
    occupancyStatus: string;
    areaBasisNote: string;
  };
  isPublicLandmark: boolean;
}

export interface DataSourceSpec {
  code: string;
  name: string;
  category: string;
  officialUrl: string | null;
  availableData: string;
  geographicCoverage: string;
  accessMethod: string;
  apiAvailability: string;
  licenseRestrictions: string;
  updateFrequency: string;
  limitations: string;
  integrationStatus:
    | 'Manual CSV Ready'
    | 'Public Reference Only'
    | 'Commercial License Required'
    | 'Phase 2/10 Portal Queue';
}

export interface MarketObservationRecord {
  id: string;
  geoSlug: string;
  geoName: string;
  projectId?: string;
  sourceCode: string;
  sourceName: string;
  observationDate: string;
  collectionDate: string;
  locationLevel: LocationLevel;
  category: PropertyCategory;
  priceType: PriceType;
  areaBasis: AreaBasis;
  pricePerSqftInr: number | null;
  monthlyRentPerSqftInr: number | null;
  sampleCount: number;
  verificationStatus: VerificationStatus;
  confidence: ConfidenceLevel;
  isSyntheticDemo: boolean;
  notes?: string;
}

export interface CsvImportValidationError {
  rowNumber: number;
  message: string;
  rawRow: string;
}

export interface CsvImportSummary {
  fileName: string;
  totalRows: number;
  accepted: MarketObservationRecord[];
  errors: CsvImportValidationError[];
  duplicateCount: number;
  persistenceStatus?: 'supabase' | 'not-imported' | 'failed';
  persistenceError?: string;
}
