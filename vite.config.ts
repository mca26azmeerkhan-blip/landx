import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: 'maplibre-gl/dist/maplibre-gl.css',
        replacement: decodeURIComponent(
          new URL('./node_modules/maplibre-gl/dist/maplibre-gl.css', import.meta.url).pathname
        ),
      },
      {
        find: 'maplibre-gl/dist/maplibre-gl-csp-worker.js',
        replacement: decodeURIComponent(
          new URL('./node_modules/maplibre-gl/dist/maplibre-gl-csp-worker.js', import.meta.url).pathname
        ),
      },
      // MapLibre's normal worker uses blob URLs, which strict hosting CSPs may
      // block. Route imports through its CSP build and emit the matching worker
      // as a same-origin Vite asset (configured by setWorkerUrl in the map).
      {
        find: 'maplibre-gl',
        replacement: decodeURIComponent(
          new URL('./node_modules/maplibre-gl/dist/maplibre-gl-csp.js', import.meta.url).pathname
        ),
      },
      { find: '@', replacement: decodeURIComponent(new URL('./src', import.meta.url).pathname) },
    ],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
});

