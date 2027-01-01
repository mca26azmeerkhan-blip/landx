const DEFAULT_PUBLIC_APP_ORIGIN = 'https://landx.mca26-azmeer-khan.workers.dev';

function isLocalDevelopmentHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.localhost')
  );
}

function configuredAppOrigin(): string | null {
  const rawValue = import.meta.env.VITE_APP_URL;
  if (typeof rawValue !== 'string' || !rawValue.trim()) return null;

  try {
    const url = new URL(rawValue.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Use a public origin for auth emails so links never point a phone at localhost. */
export function getAuthRedirectUrl(path: string): string {
  const configuredOrigin = configuredAppOrigin();
  const origin =
    configuredOrigin ??
    (isLocalDevelopmentHost(window.location.hostname)
      ? DEFAULT_PUBLIC_APP_ORIGIN
      : window.location.origin);

  return new URL(path, `${origin}/`).toString();
}
