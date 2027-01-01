import type { AreaBasis, ConfidenceLevel, PriceType, PropertyCategory } from '@/types/market';
import type {
  CsvImportSummary,
  CsvImportValidationError,
  LocationLevel,
  MarketObservationRecord,
} from '@/types/kurla';

const VALID_CATEGORIES = new Set<PropertyCategory>(['Residential', 'Commercial', 'Land']);
const VALID_PRICE_TYPES = new Set<PriceType>([
  'transaction',
  'asking',
  'rental',
  'government_reference',
  'synthetic_demo',
]);
const VALID_AREA_BASIS = new Set<AreaBasis>([
  'carpet',
  'built_up',
  'super_built_up',
  'plot_area',
  'other',
]);
const VALID_LEVELS = new Set<LocationLevel>([
  'mmr',
  'city',
  'administrative_area',
  'locality',
  'sub_locality',
  'neighbourhood',
  'road',
  'building_project',
  'parcel',
]);
const VALID_CONFIDENCE = new Set<ConfidenceLevel>(['High', 'Medium', 'Low', 'Insufficient']);
const PRICE_TYPES_BY_SOURCE: Record<string, readonly PriceType[]> = {
  IGR_EASR: ['government_reference'],
  LICENSED_PROVIDERS: ['transaction', 'asking', 'rental'],
  OWNER_BUILDER_PORTAL: ['asking', 'rental'],
};

export function getMarketObservationSourceError(sourceCode: string, priceType: PriceType): string | null {
  if (PRICE_TYPES_BY_SOURCE[sourceCode]?.includes(priceType)) return null;
  return sourceCode === 'RBI_HPI' || sourceCode === 'NHB_RESIDEX'
    ? `${sourceCode} contains index points, not ₹/sq ft. Use the separate HPI review queue.`
    : `${sourceCode} is not a source for ${priceType} ₹/sq ft observations. Choose a source that directly supports this price type.`;
}

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const REQUIRED_HEADERS = [
  'observation_date',
  'geo_slug',
  'location_level',
  'property_category',
  'price_type',
  'area_basis',
  'source_code',
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed);
}

export interface CsvImporterContext {
  fileName: string;
  validGeoNodes: Map<string, { name: string; level: LocationLevel }>;
  validSources: Map<string, string>; // code -> display name
  existingRecords: MarketObservationRecord[];
  allowSyntheticRows?: boolean;
}

/**
 * Validates and parses admin CSV market observations with strict provenance,
 * date formatting, duplicate checks, and synthetic_demo segregation.
 */
export function parseMarketObservationCsv(
  csvText: string,
  context: CsvImporterContext
): CsvImportSummary {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (rawLines.length < 2) {
    return {
      fileName: context.fileName,
      totalRows: 0,
      accepted: [],
      errors: [
        {
          rowNumber: 1,
          message: 'CSV must contain a header row and at least one observation row.',
          rawRow: rawLines[0] ?? '',
        },
      ],
      duplicateCount: 0,
    };
  }

  const headers = parseCsvLine(rawLines[0]!).map((h) => h.toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter((req) => !headers.includes(req));
  if (missingHeaders.length > 0) {
    return {
      fileName: context.fileName,
      totalRows: rawLines.length - 1,
      accepted: [],
      errors: [
        {
          rowNumber: 1,
          message: `Missing required CSV headers: ${missingHeaders.join(', ')}`,
          rawRow: rawLines[0]!,
        },
      ],
      duplicateCount: 0,
    };
  }

  const idx = (name: string) => headers.indexOf(name);
  const existingKeys = new Set(
    context.existingRecords.map(
      (r) =>
        `${r.geoSlug}|${r.observationDate}|${r.category}|${r.priceType}|${r.areaBasis}|${r.sourceCode}`
    )
  );

  const accepted: MarketObservationRecord[] = [];
  const errors: CsvImportValidationError[] = [];
  let duplicateCount = 0;
  let fileSourceCode: string | null = null;
  const todayIso = getLocalIsoDate();

  for (let rowIdx = 1; rowIdx < rawLines.length; rowIdx += 1) {
    const rawRow = rawLines[rowIdx]!;
    const cols = parseCsvLine(rawRow);
    const getCol = (name: string) => {
      const colIdx = idx(name);
      return colIdx >= 0 ? (cols[colIdx] ?? '').trim() : '';
    };

    const observationDate = getCol('observation_date');
    const geoSlug = getCol('geo_slug');
    const locationLevel = getCol('location_level') as LocationLevel;
    const category = getCol('property_category') as PropertyCategory;
    const priceType = getCol('price_type') as PriceType;
    const areaBasis = getCol('area_basis') as AreaBasis;
    const sourceCode = getCol('source_code');
    const rawPrice = getCol('price_per_sqft_inr');
    const rawRent = getCol('monthly_rent_per_sqft_inr');
    const rawSamples = getCol('sample_count');
    const rawConfidence = (getCol('confidence') || 'Medium') as ConfidenceLevel;
    const notes = getCol('notes');

    if (!isIsoDate(observationDate)) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Invalid observation_date "${observationDate}" (expected YYYY-MM-DD).`,
        rawRow,
      });
      continue;
    }

    if (observationDate > todayIso) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `observation_date ${observationDate} is in the future. Enter the date shown by the source.`,
        rawRow,
      });
      continue;
    }

    const geoNode = context.validGeoNodes.get(geoSlug);
    if (!geoNode) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Unknown geo_slug "${geoSlug}". Register locality in hierarchy before importing.`,
        rawRow,
      });
      continue;
    }

    if (!VALID_LEVELS.has(locationLevel)) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Invalid location_level "${locationLevel}".`,
        rawRow,
      });
      continue;
    }

    if (locationLevel !== geoNode.level) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `location_level "${locationLevel}" does not match ${geoSlug} (${geoNode.level}).`,
        rawRow,
      });
      continue;
    }

    if (!VALID_CATEGORIES.has(category)) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Invalid property_category "${category}". Must be Residential, Commercial, or Land.`,
        rawRow,
      });
      continue;
    }

    if (!VALID_PRICE_TYPES.has(priceType)) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Invalid price_type "${priceType}".`,
        rawRow,
      });
      continue;
    }

    if (priceType === 'synthetic_demo' && !context.allowSyntheticRows) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: 'Blocked: synthetic_demo rows cannot be imported into live observation queues.',
        rawRow,
      });
      continue;
    }

    if (!VALID_AREA_BASIS.has(areaBasis)) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Invalid area_basis "${areaBasis}".`,
        rawRow,
      });
      continue;
    }

    const sourceName = context.validSources.get(sourceCode);
    if (!sourceName) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Unknown source_code "${sourceCode}".`,
        rawRow,
      });
      continue;
    }

    const sourceError = getMarketObservationSourceError(sourceCode, priceType);
    if (sourceError) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: sourceError,
        rawRow,
      });
      continue;
    }

    if (fileSourceCode && sourceCode !== fileSourceCode) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: `This file already uses ${fileSourceCode}. Split rows by source_code and import one source per file.`,
        rawRow,
      });
      continue;
    }
    fileSourceCode ??= sourceCode;

    if (notes.trim().length < 12) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: 'Add source evidence in notes (report/table, deed reference, or source URL; at least 12 characters).',
        rawRow,
      });
      continue;
    }

    const priceVal = rawPrice ? Number(rawPrice) : null;
    const rentVal = rawRent ? Number(rawRent) : null;

    if (
      (priceVal === null || !Number.isFinite(priceVal) || priceVal <= 0) &&
      (rentVal === null || !Number.isFinite(rentVal) || rentVal <= 0)
    ) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: 'Provide a positive numeric price_per_sqft_inr or monthly_rent_per_sqft_inr.',
        rawRow,
      });
      continue;
    }

    const sampleCount = rawSamples ? Math.floor(Number(rawSamples)) : 1;
    if (!Number.isFinite(sampleCount) || sampleCount < 1) {
      errors.push({
        rowNumber: rowIdx + 1,
        message: 'sample_count must be a positive integer.',
        rawRow,
      });
      continue;
    }

    const dedupKey = `${geoSlug}|${observationDate}|${category}|${priceType}|${areaBasis}|${sourceCode}`;
    if (existingKeys.has(dedupKey)) {
      duplicateCount += 1;
      errors.push({
        rowNumber: rowIdx + 1,
        message: `Duplicate observation skipped (${dedupKey}).`,
        rawRow,
      });
      continue;
    }
    existingKeys.add(dedupKey);

    accepted.push({
      id: `obs-csv-${Date.now()}-${rowIdx}`,
      geoSlug,
      geoName: geoNode.name,
      sourceCode,
      sourceName,
      observationDate,
      collectionDate: todayIso,
      locationLevel,
      category,
      priceType,
      areaBasis,
      pricePerSqftInr: priceVal && priceVal > 0 ? priceVal : null,
      monthlyRentPerSqftInr: rentVal && rentVal > 0 ? rentVal : null,
      sampleCount,
      verificationStatus: 'pending',
      confidence: VALID_CONFIDENCE.has(rawConfidence) ? rawConfidence : 'Medium',
      isSyntheticDemo: priceType === 'synthetic_demo',
      notes: notes || `Imported via ${context.fileName} (pending admin verification)`,
    });
  }

  return {
    fileName: context.fileName,
    totalRows: rawLines.length - 1,
    accepted,
    errors,
    duplicateCount,
  };
}

export const SAMPLE_OBSERVATION_CSV_TEMPLATE = [
  'observation_date,geo_slug,location_level,property_category,price_type,area_basis,source_code,price_per_sqft_inr,monthly_rent_per_sqft_inr,sample_count,confidence,notes',
].join('\n');
