import { afterEach, describe, expect, it, vi } from 'vitest';
import { getEnvConfigStatus, inspectSupabasePublicKey } from '@/lib/env';
import {
  checkSupabaseConnection,
  getBackendAvailability,
  getSupabaseClient,
  resetSupabaseClientForTests,
} from '@/lib/supabase';

describe('Phase 3 Supabase configuration, key safety, and connection probe', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetSupabaseClientForTests();
  });

  it('supports VITE_SUPABASE_PUBLISHABLE_KEY when VITE_SUPABASE_ANON_KEY is absent', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_demo_key_12345');

    const env = getEnvConfigStatus();
    expect(env.isSupabaseConfigured).toBe(true);
    expect(env.keySource).toBe('VITE_SUPABASE_PUBLISHABLE_KEY');
    expect(env.supabaseHostPreview).toBe('example-project.supabase.co');

    const client = getSupabaseClient();
    expect(client).not.toBeNull();
    expect(getBackendAvailability().canPersistWrites).toBe(true);
  });

  it('blocks service_role or sb_secret keys from ever initializing frontend Supabase client', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_secret_dangerous_key_999');

    const env = getEnvConfigStatus();
    expect(env.isSupabaseConfigured).toBe(false);
    expect(env.supabaseAnonKey).toBeNull();
    expect(env.configWarnings[0]).toContain('Blocked a Supabase secret key');
    expect(getSupabaseClient()).toBeNull();
  });

  it('blocks a legacy service_role JWT after decoding its role claim', () => {
    const encode = (value: object) =>
      btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    const serviceRoleJwt = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role: 'service_role' })}.signature`;
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', serviceRoleJwt);

    const env = getEnvConfigStatus();
    expect(inspectSupabasePublicKey(serviceRoleJwt)).toEqual({ kind: 'secret' });
    expect(env.isSupabaseConfigured).toBe(false);
    expect(env.supabaseAnonKey).toBeNull();
    expect(getSupabaseClient()).toBeNull();
  });

  it('blocks a secret in either key variable even when the other key is public', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_public_test_key');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_secret_test_only');

    const env = getEnvConfigStatus();
    expect(env.isSupabaseConfigured).toBe(false);
    expect(env.supabaseAnonKey).toBeNull();
    expect(env.configWarnings.some((warning) => warning.includes('remove service_role'))).toBe(true);
    expect(getSupabaseClient()).toBeNull();
  });

  it('accepts a legacy anon JWT and rejects malformed key values', () => {
    const encode = (value: object) =>
      btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    const anonJwt = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role: 'anon' })}.signature`;

    expect(inspectSupabasePublicKey(anonJwt)).toEqual({ kind: 'public' });
    expect(inspectSupabasePublicKey('not-a-supabase-key')).toEqual({ kind: 'invalid' });
  });

  it('honestly reports unconfigured status in checkSupabaseConnection() when env vars are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    resetSupabaseClientForTests();

    const health = await checkSupabaseConnection();
    expect(health.configured).toBe(false);
    expect(health.reachable).toBe(false);
    expect(health.schemaReady).toBe(false);
    expect(health.error).toContain('not configured');
  });
});
