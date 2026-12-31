export interface EnvConfigStatus {
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  keySource: 'VITE_SUPABASE_ANON_KEY' | 'VITE_SUPABASE_PUBLISHABLE_KEY' | null;
  mapStyleUrl: string | null;
  appMode: 'demo' | 'live';
  isSupabaseConfigured: boolean;
  supabaseHostPreview: string | null;
  configWarnings: string[];
}

function normalizeUrl(rawValue: unknown): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function readPublicEnvString(rawValue: unknown): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  return trimmed.length > 0 ? trimmed : null;
}

type SupabaseKeyInspection =
  | { kind: 'public' }
  | { kind: 'secret' }
  | { kind: 'invalid' };

/**
 * Supabase's legacy anon/service-role keys are JWTs. Decode the role claim so
 * a service-role key cannot slip through just because its claim is encoded.
 */
export function inspectSupabasePublicKey(rawValue: unknown): SupabaseKeyInspection {
  const value = readPublicEnvString(rawValue);
  if (!value) return { kind: 'invalid' };

  if (value.toLowerCase().startsWith('sb_secret_')) {
    return { kind: 'secret' };
  }

  if (value.startsWith('sb_publishable_')) {
    return /^sb_publishable_[A-Za-z0-9_-]+$/.test(value)
      ? { kind: 'public' }
      : { kind: 'invalid' };
  }

  const segments = value.split('.');
  if (segments.length !== 3) return { kind: 'invalid' };

  try {
    const normalizedPayload = segments[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      '='
    );
    const payloadBytes = Uint8Array.from(atob(paddedPayload), (char) => char.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as { role?: unknown };

    if (payload.role === 'service_role') return { kind: 'secret' };
    if (payload.role === 'anon') return { kind: 'public' };
    return { kind: 'invalid' };
  } catch {
    return { kind: 'invalid' };
  }
}

/**
 * Checks only public VITE_* client configuration.
 * Supports VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY.
 * Explicitly blocks service_role or sb_secret_* keys from frontend usage.
 */
export function getEnvConfigStatus(): EnvConfigStatus {
  const warnings: string[] = [];
  const rawUrl = import.meta.env.VITE_SUPABASE_URL;
  const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const rawPubKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const rawMapStyle = import.meta.env.VITE_MAP_STYLE_URL;
  const rawAppMode = import.meta.env.VITE_APP_MODE;

  const supabaseUrl = normalizeUrl(rawUrl);
  const anonKey = readPublicEnvString(rawAnonKey);
  const pubKey = readPublicEnvString(rawPubKey);
  const effectiveKey = anonKey ?? pubKey;
  const anonKeyInspection = inspectSupabasePublicKey(anonKey);
  const publishableKeyInspection = inspectSupabasePublicKey(pubKey);
  const secretKeyPresent =
    (anonKey !== null && anonKeyInspection.kind === 'secret') ||
    (pubKey !== null && publishableKeyInspection.kind === 'secret');
  const effectiveKeyInspection = anonKey ? anonKeyInspection : publishableKeyInspection;
  const candidateKeySource = anonKey
    ? 'VITE_SUPABASE_ANON_KEY'
    : pubKey
      ? 'VITE_SUPABASE_PUBLISHABLE_KEY'
      : null;
  const keySource =
    effectiveKeyInspection.kind === 'public' && !secretKeyPresent ? candidateKeySource : null;

  const mapStyleUrl = normalizeUrl(rawMapStyle);

  if (typeof rawUrl === 'string' && rawUrl.trim().length > 0 && !supabaseUrl) {
    warnings.push('VITE_SUPABASE_URL is present but is not a valid HTTP/HTTPS URL.');
  }

  if (Boolean(supabaseUrl) !== Boolean(effectiveKey)) {
    warnings.push(
      'Both VITE_SUPABASE_URL and a public key (VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY) are required to initialize Supabase.'
    );
  }

  if (secretKeyPresent) {
    warnings.push(
      'Blocked a Supabase secret key in frontend env vars: remove service_role / sb_secret keys from every VITE_* variable.'
    );
  } else if (effectiveKey && effectiveKeyInspection.kind === 'invalid') {
    warnings.push(
      'The Supabase key is not a recognized public anon JWT or sb_publishable key.'
    );
  }

  const isSupabaseConfigured =
    Boolean(supabaseUrl) && effectiveKeyInspection.kind === 'public' && !secretKeyPresent;

  let supabaseHostPreview: string | null = null;
  if (supabaseUrl) {
    try {
      supabaseHostPreview = new URL(supabaseUrl).host;
    } catch {
      supabaseHostPreview = null;
    }
  }

  const appMode: 'demo' | 'live' =
    isSupabaseConfigured && rawAppMode !== 'demo' ? 'live' : 'demo';

  return {
    supabaseUrl,
    supabaseAnonKey:
      effectiveKeyInspection.kind === 'public' && !secretKeyPresent ? effectiveKey : null,
    keySource,
    mapStyleUrl,
    appMode,
    isSupabaseConfigured,
    supabaseHostPreview,
    configWarnings: warnings,
  };
}
