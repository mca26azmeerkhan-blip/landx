import { describe, expect, it } from 'vitest';
import {
  getLocalIsoDate,
  parseMarketObservationCsv,
  SAMPLE_OBSERVATION_CSV_TEMPLATE,
} from '@/lib/csvImporter';
import {
  buildSegregatedSeries,
  computeGrossRentalYieldPct,
} from '@/lib/timeSeries';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import {
  KURLA_GEO_HIERARCHY,
} from '@/services/kurlaData';
import { KURLA_DEMO_SHOWCASE_OBSERVATIONS } from './fixtures/kurlaDemoObservations';

describe('Kurla CSV observation importer', () => {
  const validGeoNodes = new Map(
    KURLA_GEO_HIERARCHY.map((n) => [n.slug, { name: n.name, level: n.level }])
  );
  const validSources = new Map(DATA_SOURCES_CATALOG.map((s) => [s.code, s.name]));

  it('provides an empty CSV header template without inventing live observations', () => {
    const summary = parseMarketObservationCsv(SAMPLE_OBSERVATION_CSV_TEMPLATE, {
      fileName: 'observations-template.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
    });

    expect(summary.totalRows).toBe(0);
    expect(summary.accepted).toHaveLength(0);
    expect(summary.errors[0]?.message).toContain('at least one observation row');
  });

  it('rejects rows whose location level does not match the registered geography node', () => {
    const csv = [
      SAMPLE_OBSERVATION_CSV_TEMPLATE,
      '2025-06-30,kurla-east,administrative_area,Residential,government_reference,carpet,IGR_EASR,16800,,8,Medium,Official e-ASR source table',
    ].join('\n');
    const summary = parseMarketObservationCsv(csv, {
      fileName: 'mismatched-location.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
    });

    expect(summary.accepted).toHaveLength(0);
    expect(summary.errors[0]?.message).toContain('does not match kurla-east (sub_locality)');
  });

  it('blocks synthetic_demo rows, unknown localities, bad dates, and duplicates', () => {
    const dirtyCsv = [
      'observation_date,geo_slug,location_level,property_category,price_type,area_basis,source_code,price_per_sqft_inr,monthly_rent_per_sqft_inr,sample_count,confidence,notes',
      '2025-06-30,kurla-east,sub_locality,Residential,synthetic_demo,carpet,IGR_EASR,16000,,5,Low,Should block synthetic',
      '2025-06-30,fake-locality,sub_locality,Residential,government_reference,carpet,IGR_EASR,16000,,5,Low,Unknown geo source table',
      'bad-date,kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,16000,,5,Low,Bad date source table',
      '2025-06-30,kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,-500,,5,Low,Negative price source table',
      '2025-06-30,kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,16800,,8,Medium,Official e-ASR reference table 2026',
      '2025-06-30,kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,16900,,8,Medium,Official e-ASR reference table duplicate',
    ].join('\n');

    const summary = parseMarketObservationCsv(dirtyCsv, {
      fileName: 'dirty.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
      allowSyntheticRows: false,
    });

    expect(summary.accepted).toHaveLength(1);
    expect(summary.errors).toHaveLength(5);
    expect(summary.duplicateCount).toBe(1);
  });

  it('keeps index-only sources out of rupees-per-square-foot observations and requires evidence', () => {
    const csv = [
      SAMPLE_OBSERVATION_CSV_TEMPLATE,
      '2026-09-30,mumbai,city,Residential,transaction,carpet,RBI_HPI,110.83,,18,High,RBI HPI city index',
      '2026-09-30,kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,18000,,3,Medium,',
    ].join('\n');

    const summary = parseMarketObservationCsv(csv, {
      fileName: 'bad-units.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
    });

    expect(summary.accepted).toHaveLength(0);
    expect(summary.errors[0]?.message).toContain('index points, not ₹/sq ft');
    expect(summary.errors[1]?.message).toContain('Add source evidence in notes');
  });

  it('requires the selected source to support the observation price type', () => {
    const csv = [
      SAMPLE_OBSERVATION_CSV_TEMPLATE,
      '2026-09-30,kurla-east,sub_locality,Residential,transaction,carpet,IGR_EASR,18000,,3,Medium,IGR e-ASR reference table',
    ].join('\n');
    const summary = parseMarketObservationCsv(csv, {
      fileName: 'source-mismatch.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
    });

    expect(summary.accepted).toHaveLength(0);
    expect(summary.errors[0]?.message).toContain('not a source for transaction');
  });

  it('rejects observations dated after today in the operator local timezone', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const csv = [
      SAMPLE_OBSERVATION_CSV_TEMPLATE,
      `${getLocalIsoDate(tomorrow)},kurla-east,sub_locality,Residential,government_reference,carpet,IGR_EASR,18000,,3,Medium,Official e-ASR reference table`,
    ].join('\n');
    const summary = parseMarketObservationCsv(csv, {
      fileName: 'future-observation.csv',
      validGeoNodes,
      validSources,
      existingRecords: [],
    });

    expect(summary.accepted).toHaveLength(0);
    expect(summary.errors[0]?.message).toContain('is in the future');
  });
});

describe('segregated historical series builder', () => {
  it('never leaks synthetic_demo rows when genuine transaction series is requested', () => {
    const result = buildSegregatedSeries(KURLA_DEMO_SHOWCASE_OBSERVATIONS, {
      geoSlug: 'kurla-east',
      geoName: 'Kurla East',
      category: 'Residential',
      priceType: 'transaction',
      metric: 'price',
      timeRange: 'MAX',
      allowSyntheticShowcase: false,
    });

    expect(result.points).toHaveLength(0);
    expect(result.latestValue).toBeNull();
  });

  it('preserves missing period gaps without padding or inventing points across 1Y and MAX', () => {
    const maxSeries = buildSegregatedSeries(KURLA_DEMO_SHOWCASE_OBSERVATIONS, {
      geoSlug: 'kurla-east',
      geoName: 'Kurla East',
      category: 'Residential',
      priceType: 'synthetic_demo',
      metric: 'price',
      timeRange: 'MAX',
      allowSyntheticShowcase: true,
    });

    expect(maxSeries.points).toHaveLength(10);
    expect(maxSeries.points.some((p) => p.time === '2023-06-30')).toBe(false);

    const oneYearSeries = buildSegregatedSeries(KURLA_DEMO_SHOWCASE_OBSERVATIONS, {
      geoSlug: 'kurla-east',
      geoName: 'Kurla East',
      category: 'Residential',
      priceType: 'synthetic_demo',
      metric: 'price',
      timeRange: '1Y',
      allowSyntheticShowcase: true,
    });

    expect(oneYearSeries.points.length).toBeLessThan(maxSeries.points.length);
    expect(oneYearSeries.points[0]?.time).toBe('2024-12-31');
    expect(oneYearSeries.latestValue).toBe(17600);
  });

  it('computes gross rental yield safely and handles zero/null edge cases', () => {
    expect(computeGrossRentalYieldPct(54, 17600)).toBeCloseTo((54 * 12) / 17600 * 100, 4);
    expect(computeGrossRentalYieldPct(null, 17600)).toBeNull();
    expect(computeGrossRentalYieldPct(54, 0)).toBeNull();
    expect(computeGrossRentalYieldPct(0, 17600)).toBe(0);
  });
});
