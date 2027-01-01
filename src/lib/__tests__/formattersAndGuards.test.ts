import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatArea, formatInr, formatSignedPercent } from '@/lib/formatters';
import { deriveConfidenceLevel, validateIndexSeriesIntegrity } from '@/lib/marketGuards';
import { getBackendAvailability, getSupabaseClient, resetSupabaseClientForTests } from '@/lib/supabase';
import { submitEnquiryAttempt } from '@/services/listingService';
import { APP_ROUTES } from '@/services/navigationService';

describe('formatters', () => {
  it('formats INR amounts in full and compact Cr/L notation', () => {
    expect(formatInr(12400000, true)).toBe('₹1.24 Cr');
    expect(formatInr(850000, true)).toBe('₹8.50 L');
    expect(formatInr(34000)).toBe('₹34,000');
    expect(formatInr(null)).toBe('Insufficient Data');
  });

  it('formats signed movement percentages with explicit direction', () => {
    expect(formatSignedPercent(4.25)).toEqual({ text: '+4.25%', direction: 'positive' });
    expect(formatSignedPercent(-1.12)).toEqual({ text: '-1.12%', direction: 'negative' });
    expect(formatSignedPercent(0)).toEqual({ text: '0.00%', direction: 'neutral' });
    expect(formatSignedPercent(null)).toEqual({ text: 'N/A', direction: 'neutral' });
  });

  it('formats property area with explicit area basis', () => {
    expect(formatArea(865, 'sqft', 'carpet')).toBe('865 sq ft (Carpet Area)');
    expect(formatArea(2050, 'sqft', 'plot_area')).toBe('2,050 sq ft (Plot Area)');
  });
});

describe('market integrity guards', () => {
  it('rejects mixing synthetic_demo records with genuine observations', () => {
    const res = validateIndexSeriesIntegrity(
      [
        { priceType: 'transaction', areaBasis: 'carpet', isSyntheticDemo: false },
        { priceType: 'synthetic_demo', areaBasis: 'carpet', isSyntheticDemo: true },
      ],
      true
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('cannot be mixed');
  });

  it('rejects synthetic_demo in official non-showcase index runs', () => {
    const res = validateIndexSeriesIntegrity(
      [{ priceType: 'synthetic_demo', areaBasis: 'carpet', isSyntheticDemo: true }],
      false
    );
    expect(res.valid).toBe(false);
  });

  it('rejects mixing different price types or area bases', () => {
    expect(
      validateIndexSeriesIntegrity([
        { priceType: 'transaction', areaBasis: 'carpet', isSyntheticDemo: false },
        { priceType: 'asking', areaBasis: 'carpet', isSyntheticDemo: false },
      ]).valid
    ).toBe(false);

    expect(
      validateIndexSeriesIntegrity([
        { priceType: 'transaction', areaBasis: 'carpet', isSyntheticDemo: false },
        { priceType: 'transaction', areaBasis: 'plot_area', isSyntheticDemo: false },
      ]).valid
    ).toBe(false);
  });

  it('accepts consistent genuine observations and derives confidence accurately', () => {
    expect(
      validateIndexSeriesIntegrity([
        { priceType: 'transaction', areaBasis: 'carpet', isSyntheticDemo: false },
        { priceType: 'transaction', areaBasis: 'carpet', isSyntheticDemo: false },
      ]).valid
    ).toBe(true);
    expect(deriveConfidenceLevel(0)).toBe('Insufficient');
    expect(deriveConfidenceLevel(3)).toBe('Low');
    expect(deriveConfidenceLevel(8)).toBe('Medium');
    expect(deriveConfidenceLevel(20)).toBe('High');
  });
});

describe('supabase readiness and route registry', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    resetSupabaseClientForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetSupabaseClientForTests();
  });

  it('returns null supabase client cleanly when env variables are absent', () => {
    resetSupabaseClientForTests();
    expect(getSupabaseClient()).toBeNull();
    const availability = getBackendAvailability();
    expect(availability.isConfigured).toBe(false);
    expect(availability.canPersistWrites).toBe(false);
    expect(availability.mode).toBe('demo');
  });

  it('never pretends backend enquiry writes succeeded', () => {
    const res = submitEnquiryAttempt('demo-kurla-01');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('live Supabase connection and authenticated account are required');
  });

  it('registers all 16 primary application routes', () => {
    expect(APP_ROUTES).toHaveLength(16);
  });
});
