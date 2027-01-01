import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { getEnvConfigStatus } from './env';

export interface BackendAvailability {
  isConfigured: boolean;
  canPersistWrites: boolean;
  mode: 'demo' | 'supabase-live';
  hostPreview: string | null;
  keySource: string | null;
  statusMessage: string;
  warnings: string[];
}

export interface ConnectionHealthCheck {
  checkedAt: string;
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  geoNodeCount: number | null;
  latencyMs: number | null;
  error: string | null;
}

let cachedClient: SupabaseClient<Database> | null | undefined;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  const env = getEnvConfigStatus();
  if (!env.isSupabaseConfigured || !env.supabaseUrl || !env.supabaseAnonKey) {
    cachedClient = null;
    return cachedClient;
  }

  cachedClient = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}

export function resetSupabaseClientForTests(): void {
  cachedClient = undefined;
}

export function getBackendAvailability(): BackendAvailability {
  const env = getEnvConfigStatus();
  if (!env.isSupabaseConfigured) {
    return {
      isConfigured: false,
      canPersistWrites: false,
      mode: 'demo',
      hostPreview: null,
      keySource: null,
      statusMessage:
        'Supabase is not configured with a valid project URL and public key. Live database reads and writes are unavailable until configuration is fixed.',
      warnings: env.configWarnings,
    };
  }

  return {
    isConfigured: true,
    canPersistWrites: true,
    mode: 'supabase-live',
    hostPreview: env.supabaseHostPreview,
    keySource: env.keySource,
    statusMessage: `Connected client configured for ${env.supabaseHostPreview} (${env.keySource}). Run Connection Health Check to verify migrations & RLS.`,
    warnings: env.configWarnings,
  };
}

/**
 * Executes a real read probe against Supabase `geo_nodes` to test connectivity and migrations.
 * Never claims a successful connection if credentials are missing or the query fails.
 */
export async function checkSupabaseConnection(): Promise<ConnectionHealthCheck> {
  const checkedAt = new Date().toISOString();
  const client = getSupabaseClient();
  if (!client) {
    return {
      checkedAt,
      configured: false,
      reachable: false,
      schemaReady: false,
      geoNodeCount: null,
      latencyMs: null,
      error: 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY are not configured.',
    };
  }

  const start = performance.now();
  try {
    const { count, error } = await client
      .from('geo_nodes')
      .select('id', { count: 'exact', head: true });
    const latencyMs = Math.round(performance.now() - start);

    if (error) {
      return {
        checkedAt,
        configured: true,
        reachable: true,
        schemaReady: false,
        geoNodeCount: null,
        latencyMs,
        error: error.message,
      };
    }

    return {
      checkedAt,
      configured: true,
      reachable: true,
      schemaReady: true,
      geoNodeCount: count ?? 0,
      latencyMs,
      error: null,
    };
  } catch (err) {
    return {
      checkedAt,
      configured: true,
      reachable: false,
      schemaReady: false,
      geoNodeCount: null,
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'Network error reaching Supabase',
    };
  }
}
