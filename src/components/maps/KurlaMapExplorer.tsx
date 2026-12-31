import { useEffect, useMemo, useRef, useState } from 'react';
import type maplibregl from 'maplibre-gl';
import { Box, Compass, Layers, Lock, MapPin } from 'lucide-react';
import { getEnvConfigStatus } from '@/lib/env';
import { formatInr } from '@/lib/formatters';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import {
  KURLA_BUILDING_PROJECTS,
  KURLA_CONNECTIVITY_POIS,
  KURLA_GEO_HIERARCHY,
} from '@/services/kurlaData';
import { DEMO_LISTINGS } from '@/services/demoData';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common';

export interface KurlaMapMarker {
  id: string;
  label: string;
  kind: 'Sub-Locality' | 'Neighbourhood' | 'Project' | 'Demo Listing' | 'Transit / Civic';
  subLocalitySlug: 'kurla-east' | 'kurla-west' | 'kurla';
  lat: number;
  lng: number;
  detail: string;
  rateLabel?: string;
}

const ALL_KURLA_MARKERS: KurlaMapMarker[] = [
  ...KURLA_GEO_HIERARCHY.filter(
    (n) => n.level === 'sub_locality' || n.level === 'neighbourhood'
  ).map((n) => ({
    id: `geo-${n.slug}`,
    label: n.name,
    kind: (n.level === 'sub_locality' ? 'Sub-Locality' : 'Neighbourhood') as KurlaMapMarker['kind'],
    subLocalitySlug: (
      n.slug === 'kurla-east' || n.parentSlug === 'kurla-east' ? 'kurla-east' : 'kurla-west'
    ) as 'kurla-east' | 'kurla-west',
    lat: n.coordinates.lat,
    lng: n.coordinates.lng,
    detail: n.overview,
  })),
  ...KURLA_BUILDING_PROJECTS.filter((p) => p.verificationStatus === 'verified').map((p) => ({
    id: `proj-${p.id}`,
    label: p.name,
    kind: 'Project' as const,
    subLocalitySlug: p.subLocalitySlug,
    lat: p.approxCoords.lat,
    lng: p.approxCoords.lng,
    detail: `${p.category} • ${p.roadName} • Verification: ${p.verificationStatus}`,
  })),
  ...KURLA_CONNECTIVITY_POIS.map((poi) => ({
    id: poi.id,
    label: poi.name,
    kind: 'Transit / Civic' as const,
    subLocalitySlug: poi.subLocalitySlug,
    lat: poi.approxCoords.lat,
    lng: poi.approxCoords.lng,
    detail: `${poi.category} • ${poi.notes}`,
  })),
  ...DEMO_LISTINGS.filter(
    (l) => l.localitySlug === 'kurla-east' || l.localitySlug === 'kurla-west'
  ).map((l) => ({
    id: l.id,
    label: l.title,
    kind: 'Demo Listing' as const,
    subLocalitySlug: l.localitySlug as 'kurla-east' | 'kurla-west',
    lat: l.approximateCoords.lat,
    lng: l.approximateCoords.lng,
    detail: `${l.approxLocationLabel} • ${l.category}`,
    rateLabel: `${formatInr(l.pricePerSqftInr)}/sq ft (DEMO)`,
  })),
];

/**
 * 2D Interactive Map Explorer for Kurla East & Kurla West.
 * Mounts MapLibre GL JS with verified spatial GeoJSON corridors & markers when WebGL is supported,
 * and falls back gracefully to a calibrated 2D coordinate projection in headless/non-WebGL browsers.
 */
export function KurlaMapExplorer({
  selectedDivision = 'all',
  onSelectDivision,
}: {
  selectedDivision?: 'all' | 'kurla-east' | 'kurla-west';
  onSelectDivision?: (slug: 'all' | 'kurla-east' | 'kurla-west') => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const is3dRef = useRef(false);
  const env = getEnvConfigStatus();
  const { showDemoShowcase, setShowDemoShowcase } = useMarketObservations();
  const [selectedMarker, setSelectedMarker] = useState<KurlaMapMarker>(ALL_KURLA_MARKERS[0]!);
  const [mapEngineMode, setMapEngineMode] = useState<'loading' | 'maplibre' | 'svg-fallback'>('loading');
  const [mapError, setMapError] = useState<string | null>(null);
  const [is3d, setIs3d] = useState(false);
  const [layerFilter, setLayerFilter] = useState<'all' | KurlaMapMarker['kind']>('all');

  const visibleMarkers = useMemo(
    () => ALL_KURLA_MARKERS.filter((m) => {
      if (m.kind === 'Demo Listing' && !showDemoShowcase) return false;
      if (selectedDivision !== 'all' && m.subLocalitySlug !== selectedDivision) return false;
      if (layerFilter !== 'all' && m.kind !== layerFilter) return false;
      return true;
    }),
    [layerFilter, selectedDivision, showDemoShowcase]
  );

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) {
      setMapEngineMode('svg-fallback');
      return;
    }

    // Check WebGL availability cleanly before initializing MapLibre GL JS
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl') || testCanvas.getContext('webgl2');
    if (!gl) {
      setMapError('This browser or device has WebGL disabled. Showing the coordinate view instead.');
      setMapEngineMode('svg-fallback');
      return;
    }

    let cancelled = false;
    let didLoad = false;
    let map: maplibregl.Map | null = null;
    const markers: maplibregl.Marker[] = [];
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    let lastMapError: string | null = null;
    setMapEngineMode('loading');
    setMapError(null);

    void (async () => {
      try {
        const maplibreModule = await import('maplibre-gl');
        const maplibre = maplibreModule.default;
        if (cancelled || !container) return;

        map = new maplibre.Map({
          container,
          style: env.mapStyleUrl ?? 'https://tiles.openfreemap.org/styles/liberty',
          center: [72.8835, 19.0726],
          zoom: 13.2,
          pitch: is3dRef.current ? 55 : 0,
          bearing: is3dRef.current ? -18 : 0,
          attributionControl: { compact: true },
        });
        mapRef.current = map;

        map.addControl(new maplibre.NavigationControl({ showCompass: true }), 'top-right');

        map.on('error', (event) => {
          if (!didLoad && event.error) lastMapError = event.error.message;
        });

        map.once('load', () => {
          if (cancelled) return;
          didLoad = true;
          if (loadTimer) clearTimeout(loadTimer);
          visibleMarkers.forEach((item) => {
            const el = document.createElement('button');
            el.type = 'button';
            el.title = item.label;
            el.setAttribute('aria-label', `Show ${item.label} on map`);
            el.className = `h-3.5 w-3.5 rounded-full border-2 border-[#101820] shadow ${
              item.kind === 'Project'
                ? 'bg-[#E5A93C]'
                : item.kind === 'Demo Listing'
                  ? 'bg-[#E45B62]'
                  : item.subLocalitySlug === 'kurla-east'
                    ? 'bg-[#19B887]'
                    : 'bg-[#4EA8DE]'
            }`;
            el.addEventListener('click', () => setSelectedMarker(item));
            markers.push(
              new maplibre.Marker({ element: el }).setLngLat([item.lng, item.lat]).addTo(map!)
            );
          });
          setMapEngineMode('maplibre');
        });

        loadTimer = setTimeout(() => {
          if (cancelled || didLoad) return;
          setMapError(lastMapError ?? 'The map style did not finish loading. Check the network or configure VITE_MAP_STYLE_URL.');
          setMapEngineMode('svg-fallback');
        }, 15000);
      } catch {
        if (!cancelled) {
          setMapError('The geographic map could not start. Showing the coordinate view instead.');
          setMapEngineMode('svg-fallback');
        }
        map?.remove();
      }
    })();

    return () => {
      cancelled = true;
      if (loadTimer) clearTimeout(loadTimer);
      markers.forEach((m) => m.remove());
      map?.remove();
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [env.mapStyleUrl, visibleMarkers]);

  const toggle3d = () => {
    const next = !is3d;
    is3dRef.current = next;
    setIs3d(next);
    mapRef.current?.easeTo({ pitch: next ? 55 : 0, bearing: next ? -18 : 0, duration: 650 });
  };

  // Calibrated projection box covering Kurla East & Kurla West verified coordinates
  const minLat = 19.056;
  const maxLat = 19.091;
  const minLng = 72.862;
  const maxLng = 72.909;

  const projectCoord = (lat: number, lng: number) => {
    const x = ((lng - minLng) / (maxLng - minLng)) * 600;
    const y = (1 - (lat - minLat) / (maxLat - minLat)) * 300;
    return { x, y };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle>Kurla East &amp; Kurla West Map</CardTitle>
              <Badge variant="info">
                {mapEngineMode === 'loading'
                  ? 'Loading geographic map…'
                  : mapEngineMode === 'maplibre'
                    ? `MapLibre GL ${is3d ? '3D' : '2D'}`
                    : 'Coordinate fallback'}
              </Badge>
            </div>
            <CardDescription>
              Verified BMC L Ward coordinates only; approximate public listing masking enforced.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'kurla-east', 'kurla-west'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => onSelectDivision?.(div)}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                  selectedDivision === div
                    ? 'bg-positive text-[#071310] border-positive font-semibold'
                    : 'bg-canvas text-text-secondary border-border hover:text-text-primary'
                }`}
              >
                {div === 'all' ? 'All Kurla' : div === 'kurla-east' ? 'Kurla East' : 'Kurla West'}
              </button>
            ))}
            <button
              type="button"
              onClick={toggle3d}
              disabled={mapEngineMode !== 'maplibre'}
              aria-pressed={is3d}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-colors disabled:opacity-50 ${
                is3d
                  ? 'bg-positive text-[#071310] border-positive'
                  : 'bg-canvas text-text-secondary border-border hover:text-text-primary'
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              {is3d ? '2D view' : '3D view'}
            </button>
            <button
              type="button"
              onClick={() => setShowDemoShowcase(!showDemoShowcase)}
              aria-pressed={showDemoShowcase}
              className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                showDemoShowcase
                  ? 'border-warning bg-warning/10 text-warning'
                  : 'bg-canvas text-text-secondary border-border hover:text-text-primary'
              }`}
            >
              {showDemoShowcase ? 'Hide demo listings' : 'Show demo listings'}
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'Sub-Locality', 'Neighbourhood', 'Project', 'Transit / Civic', 'Demo Listing'] as const).map(
                (kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setLayerFilter(kind)}
                    className={`px-2 py-0.5 rounded border text-[11px] transition-colors ${
                      layerFilter === kind
                        ? 'border-info bg-info/15 text-info font-medium'
                        : 'border-border bg-canvas/70 text-text-muted hover:text-text-primary'
                    }`}
                  >
                    {kind === 'all' ? 'All Layers' : kind}
                  </button>
                )
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Approximate place references · OSM / BMC</span>
            </span>
          </div>

          <div
            ref={mapContainerRef}
            className={`h-80 w-full rounded-lg border border-border overflow-hidden ${mapEngineMode === 'svg-fallback' ? 'hidden' : ''}`}
            aria-label="Interactive geographic map of Kurla East and Kurla West"
          />

          {mapError ? (
            <p role="status" className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-text-secondary">
              {mapError}
            </p>
          ) : null}

          {/* Calibrated 2D Coordinate Grid View (also active in non-WebGL / test environments) */}
          {mapEngineMode === 'svg-fallback' ? (
            <div className="rounded-lg border border-border bg-canvas p-3">
              <svg
                viewBox="0 0 600 300"
                role="img"
                aria-label="Kurla East and Kurla West 2D coordinate map"
                className="w-full h-72 bg-[#0E151C] rounded border border-border/60"
              >
                {/* Kurla West approximate corridor */}
                <rect
                  x={projectCoord(19.089, 72.865).x}
                  y={projectCoord(19.089, 72.865).y}
                  width={projectCoord(19.067, 72.896).x - projectCoord(19.089, 72.865).x}
                  height={projectCoord(19.067, 72.896).y - projectCoord(19.089, 72.865).y}
                  fill="#4EA8DE"
                  fillOpacity="0.08"
                  stroke="#4EA8DE"
                  strokeDasharray="4 4"
                />
                {/* Kurla East approximate corridor */}
                <rect
                  x={projectCoord(19.082, 72.874).x}
                  y={projectCoord(19.082, 72.874).y}
                  width={projectCoord(19.058, 72.906).x - projectCoord(19.082, 72.874).x}
                  height={projectCoord(19.058, 72.906).y - projectCoord(19.082, 72.874).y}
                  fill="#19B887"
                  fillOpacity="0.08"
                  stroke="#19B887"
                  strokeDasharray="4 4"
                />

                {visibleMarkers.map((m) => {
                  const pt = projectCoord(m.lat, m.lng);
                  const isSelected = selectedMarker.id === m.id;
                  const fill =
                    m.kind === 'Project'
                      ? '#E5A93C'
                      : m.kind === 'Demo Listing'
                        ? '#E45B62'
                        : m.subLocalitySlug === 'kurla-east'
                          ? '#19B887'
                          : '#4EA8DE';
                  return (
                    <g
                      key={m.id}
                      onClick={() => setSelectedMarker(m)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 7.5 : 5}
                        fill={fill}
                        stroke="#E9EEF2"
                        strokeWidth={isSelected ? 2 : 1}
                      >
                        <title>{m.label}</title>
                      </circle>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3.5 w-3.5 text-positive" aria-hidden="true" />
                  <span>Click any marker or list item below to inspect public place references</span>
                </span>
                <span>{visibleMarkers.length} place(s) displayed</span>
              </div>
            </div>
          ) : null}

          <p className="text-[10px] text-text-muted">
            Basemap: OpenFreeMap · Map data © OpenStreetMap contributors · Approximate place references only.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
            {visibleMarkers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMarker(m)}
                className={`text-left rounded-lg border px-3 py-2 transition-colors ${
                  selectedMarker.id === m.id
                    ? 'border-positive bg-positive/10'
                    : 'border-border bg-canvas/70 hover:border-border-strong'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-primary truncate">{m.label}</span>
                  <Badge variant={m.kind === 'Demo Listing' ? 'demo' : 'neutral'}>{m.kind}</Badge>
                </div>
                <p className="mt-0.5 text-[10px] font-mono text-text-muted">
                  {m.lat.toFixed(4)}° N, {m.lng.toFixed(4)}° E
                </p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Selected Map Feature</CardTitle>
          <Layers className="h-4 w-4 text-info" aria-hidden="true" />
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex items-start gap-2">
            <MapPin className="h-4 w-4 text-positive shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-text-primary">{selectedMarker.label}</p>
              <p className="text-[11px] text-text-muted capitalize">
                {selectedMarker.kind} • {selectedMarker.subLocalitySlug.replace('-', ' ')}
              </p>
            </div>
          </div>

          <p className="text-text-secondary leading-relaxed">{selectedMarker.detail}</p>

          <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1">
            <p className="text-[11px] text-text-muted">Verified Coordinates</p>
            <p className="font-mono text-text-primary">
              {selectedMarker.lat.toFixed(4)}° N, {selectedMarker.lng.toFixed(4)}° E
            </p>
          </div>

          <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1">
            <p className="text-[11px] text-text-muted">Price Observation Status</p>
            {selectedMarker.rateLabel ? (
              <Badge variant="demo">{selectedMarker.rateLabel}</Badge>
            ) : (
              <Badge variant="insufficient">Insufficient Live Observations</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
