import type { AreaBasis, AreaUnit, MmrRegion, PriceType, PropertyCategory } from './market';

export type ListingIntent = 'buy' | 'rent';

export type ListingStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'suspended'
  | 'withdrawn';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type SellerType = 'owner' | 'builder' | 'broker';

export type FurnishingStatus = 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished' | 'Bare Shell' | 'N/A';

export type PossessionStatus = 'Ready to Move' | 'Under Construction' | 'New Launch' | 'Immediate Plot';

export interface PropertyListing {
  id: string;
  title: string;
  intent: ListingIntent;
  category: PropertyCategory;
  region: MmrRegion;
  localitySlug: string;
  localityName: string;
  /** Public six-digit postal code when supplied; postal areas are not valuation zones. */
  postalCode?: string | null;
  projectId?: string;
  askingPriceInr: number;
  monthlyRentAskingInr: number | null;
  areaValue: number;
  areaUnit: AreaUnit;
  areaSqft: number;
  areaBasis: AreaBasis;
  pricePerSqftInr: number;
  bhk: number | null;
  furnishing: FurnishingStatus;
  possessionStatus: PossessionStatus;
  sellerType: SellerType;
  sellerDisplayName: string;
  verificationStatus: VerificationStatus;
  listingStatus: ListingStatus;
  approxLocationLabel: string;
  approximateCoords: {
    lat: number | null;
    lng: number | null;
  };
  priceType: Extract<PriceType, 'asking' | 'synthetic_demo'>;
  isSyntheticDemo: boolean;
  sourceLabel: string;
  updatedAt: string;
  highlights: string[];
  risks: string[];
}

export interface PropertyFilterState {
  search: string;
  intent: 'all' | ListingIntent;
  category: 'all' | PropertyCategory;
  region: 'all' | MmrRegion;
  localitySlug: string;
  maxBudgetInr: number | null;
  verificationOnly: boolean;
}

export const DEFAULT_PROPERTY_FILTERS: PropertyFilterState = {
  search: '',
  intent: 'all',
  category: 'all',
  region: 'all',
  localitySlug: '',
  maxBudgetInr: null,
  verificationOnly: false,
};
