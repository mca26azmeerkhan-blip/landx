import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

if (typeof window !== 'undefined' && typeof window.URL.createObjectURL !== 'function') {
  window.URL.createObjectURL = () => 'blob:mock';
}

beforeEach(() => {
  // Tests stay in the offline demo mode even when a developer has local
  // Supabase credentials in .env.local.
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});
