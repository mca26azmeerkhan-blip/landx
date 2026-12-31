import { describe, expect, it } from 'vitest';
import {
  parseMarketObservationCsv,
  SAMPLE_OBSERVATION_CSV_TEMPLATE,
} from '@/lib/csvImporter';
import {
  buildSegregatedSeries,
  computeGrossRentalYieldPct,
} from '@/lib/timeSeries';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import {
  KURLA_DEMO_SHOWCASE_OBSERVATIONS,
  KURLA_GEO_HIERARCHY,
} from '@/services/kurlaData';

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
      '2025-06-30,kurla-east,administrative_area,Residential,transaction,carpet,IGR_EASR,16800,,8,Medium,Wrong location level',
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
      '2025-06-30,fake-locality,sub_locality,Residential,transaction,carpet,IGR_EASR,16000,,5,Low,Unknown geo',
      'bad-date,kurla-east,sub_locality,Residential,transaction,carpet,IGR_EASR,16000,,5,Low,Bad date',
      '2025-06-30,kurla-east,sub_locality,Residential,transaction,carpet,IGR_EASR,-500,,5,Low,Negative price',
      '2025-06-30,kurla-east,sub_locality,Residential,transaction,carpet,IGR_EASR,16800,,8,Medium,Valid row',
      '2025-06-30,kurla-east,sub_locality,Residential,transaction,carpet,IGR_EASR,16900,,8,Medium,Duplicate key row',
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
