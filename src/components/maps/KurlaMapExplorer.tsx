import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMapInstance } from 'maplibre-gl';
import mapLibreWorkerUrl from '../../../node_modules/maplibre-gl/dist/maplibre-gl-csp-worker.js?url';
import { Link } from 'react-router-dom';
import { Box, Compass, Layers, Lock, MapPin, Search } from 'lucide-react';
import { getEnvConfigStatus } from '@/lib/env';
import { formatInr } from '@/lib/formatters';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { DEFAULT_PROPERTY_FILTERS, type PropertyListing } from '@/types/property';
import {
  fetchPublishedPropertiesFromDb,
  fetchPublicLocationsForMap,
  fetchPublicProjectsForMap,
  type PublicMapLocation,
  type PublicMapProject,
} from '@/services/marketplaceDbService';
import {
  KURLA_BUILDING_PROJECTS,
  KURLA_CONNECTIVITY_POIS,
  KURLA_GEO_HIERARCHY,
} from '@/services/kurlaData';
import { DEMO_LISTINGS } from '@/services/demoData';
import { MMR_URBAN_LOCAL_BODIES } from '@/services/mmrCoverage';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common';

export interface KurlaMapMarker {
  id: string;
  label: string;
  kind: 'MMR Urban Local Body' | 'Sub-Locality' | 'Neighbourhood' | 'Project' | 'Published Listing' | 'Demo Listing' | 'Transit / Civic';
  areaLabel: string;
  subLocalitySlug?: 'kurla-east' | 'kurla-west' | 'kurla';
  lat: number;
  lng: number;
  detail: string;
  sourceUrl?: string;
  rateLabel?: string;
  postalCode?: string | null;
  listing?: PropertyListing;
  verificationStatus?: string;
  geoSlug?: string;
  propertyCategory?: PropertyListing['category'];
}

const MMR_MAP_MARKERS: KurlaMapMarker[] = MMR_URBAN_LOCAL_BODIES.map((place) => ({
  id: `mmr-${place.slug}`,
  geoSlug: place.slug,
  label: place.name,
  kind: 'MMR Urban Local Body',
  areaLabel: place.kind,
  lat: place.coordinates.lat,
  lng: place.coordinates.lng,
  detail: `${place.kind} • Approximate public town-centre reference. This point does not represent the municipal boundary or verified market coverage.`,
  sourceUrl: place.coordinateReferenceUrl,
}));

const KURLA_MAP_MARKERS: KurlaMapMarker[] = [
  ...KURLA_GEO_HIERARCHY.filter(
    (n) => n.level === 'sub_locality' || n.level === 'neighbourhood'
  ).map((n) => ({
    id: `geo-${n.slug}`,
    geoSlug: n.slug,
    label: n.name,
    kind: (n.level === 'sub_locality' ? 'Sub-Locality' : 'Neighbourhood') as KurlaMapMarker['kind'],
    areaLabel: n.parentSlug === 'kurla-west' || n.slug === 'kurla-west' ? 'Kurla West' : 'Kurla East',
    subLocalitySlug: (
      n.slug === 'kurla-east' || n.parentSlug === 'kurla-east' ? 'kurla-east' : 'kurla-west'
    ) as 'kurla-east' | 'kurla-west',
    lat: n.coordinates.lat,
    lng: n.coordinates.lng,
    detail: n.overview,
  })),
  ...KURLA_BUILDING_PROJECTS.filter((p) => p.verificationStatus === 'verified').map((p) => ({
    id: `proj-${p.id}`,
    geoSlug: p.subLocalitySlug,
    propertyCategory: p.category,
    label: p.name,
    kind: 'Project' as const,
    areaLabel: p.subLocalitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West',
    subLocalitySlug: p.subLocalitySlug,
    lat: p.approxCoords.lat,
    lng: p.approxCoords.lng,
    detail: `${p.category} • ${p.roadName} • Verification: ${p.verificationStatus}`,
  })),
  ...KURLA_CONNECTIVITY_POIS.map((poi) => ({
    id: poi.id,
    geoSlug: poi.subLocalitySlug,
    label: poi.name,
    kind: 'Transit / Civic' as const,
    areaLabel: poi.subLocalitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West',
    subLocalitySlug: poi.subLocalitySlug,
    lat: poi.approxCoords.lat,
    lng: poi.approxCoords.lng,
    detail: `${poi.category} • ${poi.notes}`,
  })),
  ...DEMO_LISTINGS.flatMap((l) => {
    if (
      (l.localitySlug !== 'kurla-east' && l.localitySlug !== 'kurla-west') ||
      l.approximateCoords.lat == null || l.approximateCoords.lng == null
    ) return [];
    return [{
      id: l.id,
      geoSlug: l.localitySlug,
      label: l.title,
      kind: 'Demo Listing' as const,
      areaLabel: l.localitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West',
      subLocalitySlug: l.localitySlug as 'kurla-east' | 'kurla-west',
      lat: l.approximateCoords.lat,
      lng: l.approximateCoords.lng,
      detail: `${l.approxLocationLabel} • ${l.category}`,
      rateLabel: `${formatInr(l.pricePerSqftInr)}/sq ft (DEMO)`,
    }];
  }),
];

const CURATED_GEO_SLUGS = new Set([
  ...MMR_MAP_MARKERS.map((marker) => marker.geoSlug),
  ...KURLA_MAP_MARKERS.map((marker) => marker.geoSlug),
]);

/**
 * Interactive MMR map with a detailed Kurla East & West pilot view.
 * Mounts MapLibre GL JS with public MMR/Kurla reference markers when WebGL is supported,
 * and falls back to a calibrated 2D coordinate projection in non-WebGL browsers.
 */
export function KurlaMapExplorer({
  selectedDivision = 'mmr',
  onSelectDivision,
}: {
    selectedDivision?: 'mmr' | 'all' | 'kurla-east' | 'kurla-west';
    onSelectDivision?: (slug: 'mmr' | 'all' | 'kurla-east' | 'kurla-west') => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMapInstance | null>(null);
  const mapLibreModuleRef = useRef<typeof import('maplibre-gl') | null>(null);
  const markersRef = useRef<Array<{ remove: () => void }>>([]);
  const is3dRef = useRef(false);
  const env = getEnvConfigStatus();
  const { showDemoShowcase, setShowDemoShowcase, verifiedObservations } = useMarketObservations();
  const [selectedMarker, setSelectedMarker] = useState<KurlaMapMarker>(MMR_MAP_MARKERS[0]!);
  const [mapEngineMode, setMapEngineMode] = useState<'loading' | 'maplibre' | 'svg-fallback'>('loading');
  const [mapError, setMapError] = useState<string | null>(null);
  const [is3d, setIs3d] = useState(false);
  const [layerFilter, setLayerFilter] = useState<'all' | KurlaMapMarker['kind']>('all');
  const [search, setSearch] = useState('');
  const [intentFilter, setIntentFilter] = useState<'all' | 'buy' | 'rent'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Residential' | 'Commercial' | 'Land'>('all');
  const [liveListings, setLiveListings] = useState<PropertyListing[]>([]);
  const [liveProjects, setLiveProjects] = useState<PublicMapProject[]>([]);
  const [liveLocations, setLiveLocations] = useState<PublicMapLocation[]>([]);
  const [liveDataError, setLiveDataError] = useState<string | null>(null);
  const [loadingLiveData, setLoadingLiveData] = useState(false);

  useEffect(() => {
    if (!env.isSupabaseConfigured) return;
    let active = true;
    setLoadingLiveData(true);
    void Promise.all([
      fetchPublishedPropertiesFromDb(DEFAULT_PROPERTY_FILTERS),
      fetchPublicProjectsForMap(),
      fetchPublicLocationsForMap(),
    ]).then(([listingResult, projectResult, locationResult]) => {
      if (!active) return;
      setLiveListings(listingResult.ok ? listingResult.listings : []);
      setLiveProjects(projectResult.ok ? projectResult.projects : []);
      setLiveLocations(locationResult.ok ? locationResult.locations : []);
      const errors = [listingResult.error, projectResult.error, locationResult.error].filter(Boolean);
      setLiveDataError(errors.length ? errors.join(' ') : null);
      setLoadingLiveData(false);
    }).catch((error: unknown) => {
      if (!active) return;
      setLiveDataError(error instanceof Error ? error.message : 'Could not load live map records.');
      setLoadingLiveData(false);
    });
    return () => { active = false; };
  }, [env.isSupabaseConfigured]);

  const liveMapMarkers = useMemo<KurlaMapMarker[]>(() => [
    ...liveLocations
      .filter((location) => !CURATED_GEO_SLUGS.has(location.slug))
      .map((location) => ({
        id: `live-location-${location.id}`,
        geoSlug: location.slug,
        label: location.name,
        kind: location.level === 'neighbourhood' ? 'Neighbourhood' as const : 'Sub-Locality' as const,
        areaLabel: location.name,
        lat: location.lat,
        lng: location.lng,
        detail: `${location.level.replaceAll('_', ' ')} • Public approximate place reference. No administrative or PIN boundary is implied.`,
      })),
    ...liveProjects.map((project) => ({
      id: `live-project-${project.id}`,
      geoSlug: project.localitySlug,
      propertyCategory: project.category,
      label: project.name,
      kind: 'Project' as const,
      areaLabel: project.localityName,
      lat: project.lat,
      lng: project.lng,
      detail: `${project.category} project • ${project.localityName} • ${project.verificationStatus}: ${project.verificationNote}`,
      verificationStatus: project.verificationStatus,
    })),
    ...liveListings.flatMap((listing) => {
      const { lat, lng } = listing.approximateCoords;
      if (lat == null || lng == null) return [];
      return [{
      id: `live-listing-${listing.id}`,
      geoSlug: listing.localitySlug,
      label: listing.title,
      kind: 'Published Listing' as const,
      areaLabel: listing.localityName,
      lat,
      lng,
      detail: `${listing.intent === 'buy' ? 'For sale' : 'For rent'} • ${listing.category} • ${listing.approxLocationLabel} • Approximate locality point; exact property address is private.`,
      postalCode: listing.postalCode,
      listing,
      verificationStatus: listing.verificationStatus,
      }];
    }),
  ], [liveListings, liveLocations, liveProjects]);

  const visibleMarkers = useMemo(() => {
    const pilotBounds = { minLat: 19.05, maxLat: 19.10, minLng: 72.85, maxLng: 72.92 };
    const inKurlaPilot = (marker: KurlaMapMarker) =>
      marker.subLocalitySlug != null || (
        marker.lat >= pilotBounds.minLat && marker.lat <= pilotBounds.maxLat &&
        marker.lng >= pilotBounds.minLng && marker.lng <= pilotBounds.maxLng
      );
    const divisionMarkers = selectedDivision === 'mmr'
      ? [...MMR_MAP_MARKERS, ...KURLA_MAP_MARKERS.filter((m) => m.kind !== 'Demo Listing'), ...liveMapMarkers]
      : [
          ...KURLA_MAP_MARKERS,
          ...liveMapMarkers.filter((marker) => {
            if (selectedDivision === 'all') return inKurlaPilot(marker);
            return marker.geoSlug?.includes(selectedDivision) ||
              marker.listing?.localitySlug.includes(selectedDivision) ||
              marker.areaLabel.toLowerCase().includes(selectedDivision.replace('-', ' '));
          }),
        ];
    const q = search.trim().toLowerCase();
    return divisionMarkers.filter((m) => {
      if (m.kind === 'Demo Listing' && !showDemoShowcase) return false;
      if (selectedDivision === 'kurla-east' && m.subLocalitySlug !== 'kurla-east' && !m.areaLabel.toLowerCase().includes('kurla east') && !m.geoSlug?.includes('kurla-east')) return false;
      if (selectedDivision === 'kurla-west' && m.subLocalitySlug !== 'kurla-west' && !m.areaLabel.toLowerCase().includes('kurla west') && !m.geoSlug?.includes('kurla-west')) return false;
      if (m.listing && intentFilter !== 'all' && m.listing.intent !== intentFilter) return false;
      if (m.listing && categoryFilter !== 'all' && m.listing.category !== categoryFilter) return false;
      if (m.propertyCategory && categoryFilter !== 'all' && m.propertyCategory !== categoryFilter) return false;
      if (layerFilter !== 'all' && m.kind !== layerFilter) return false;
      if (q && !`${m.label} ${m.areaLabel} ${m.detail} ${m.postalCode ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categoryFilter, intentFilter, layerFilter, liveMapMarkers, search, selectedDivision, showDemoShowcase]);

  const selectedObservations = useMemo(() => {
    if (!selectedMarker.geoSlug) return [];
    return verifiedObservations
      .filter((observation) => observation.geoSlug === selectedMarker.geoSlug && !observation.isSyntheticDemo)
      .sort((a, b) => b.observationDate.localeCompare(a.observationDate))
      .slice(0, 4);
  }, [selectedMarker.geoSlug, verifiedObservations]);

  const selectMapMarker = useCallback((marker: KurlaMapMarker) => {
    setSelectedMarker(marker);
    mapRef.current?.easeTo({
      center: [marker.lng, marker.lat],
      zoom: Math.max(mapRef.current.getZoom(), 12.5),
      duration: 450,
    });
  }, []);

  useEffect(() => {
    if (!visibleMarkers.some((marker) => marker.id === selectedMarker.id)) {
      setSelectedMarker(visibleMarkers[0] ?? MMR_MAP_MARKERS[0]!);
    }
  }, [selectedMarker.id, visibleMarkers]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) {
      setMapEngineMode('svg-fallback');
      return;
    }

    // Check WebGL availability cleanly before initializing MapLibre GL JS.
    const testCanvas = document.createElement('canvas');
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      gl = testCanvas.getContext('webgl') || testCanvas.getContext('webgl2');
    } catch {
      gl = null;
    }
    if (!gl) {
      setMapError('This browser or device has WebGL disabled. Showing the coordinate view instead.');
      setMapEngineMode('svg-fallback');
      return;
    }

    let cancelled = false;
    let didLoad = false;
    let map: MapLibreMapInstance | null = null;
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    let lastMapError: string | null = null;
    setMapEngineMode('loading');
    setMapError(null);

    void import('maplibre-gl')
      .then((maplibre) => {
        if (cancelled) return;

        // Use MapLibre's CSP bundle and its emitted, same-origin worker asset.
        // The worker cannot be reliably resolved from the main bundle at runtime.
        maplibre.setWorkerUrl(mapLibreWorkerUrl);
        mapLibreModuleRef.current = maplibre;
        map = new maplibre.Map({
          container,
          style: env.mapStyleUrl ?? 'https://tiles.openfreemap.org/styles/liberty',
          center: [73.05, 19.17],
          zoom: 8.2,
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
          setMapEngineMode('maplibre');
        });

        loadTimer = setTimeout(() => {
          if (cancelled || didLoad) return;
          setMapError(lastMapError
            ? 'The map service or its worker did not start. Check the browser console and network access; public references remain available below.'
            : 'The map style did not finish loading. Check network access or configure VITE_MAP_STYLE_URL.');
          map?.remove();
          if (mapRef.current === map) mapRef.current = null;
          setMapEngineMode('svg-fallback');
        }, 15000);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error('MapLibre initialization failed', error);
          setMapError('MapLibre could not initialize in this browser. Showing the public coordinate references instead.');
          setMapEngineMode('svg-fallback');
        }
        map?.remove();
      });

    return () => {
      cancelled = true;
      if (loadTimer) clearTimeout(loadTimer);
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map?.remove();
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [env.mapStyleUrl]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = mapLibreModuleRef.current;
    if (!map || !maplibre || mapEngineMode !== 'maplibre' || visibleMarkers.length === 0) return;

    markersRef.current.forEach((marker) => marker.remove());
    const markerBounds = visibleMarkers.reduce(
      (bounds, item) => ({
        minLat: Math.min(bounds.minLat, item.lat),
        maxLat: Math.max(bounds.maxLat, item.lat),
        minLng: Math.min(bounds.minLng, item.lng),
        maxLng: Math.max(bounds.maxLng, item.lng),
      }),
      { minLat: Infinity, maxLat: -Infinity, minLng: Infinity, maxLng: -Infinity }
    );
    if (visibleMarkers.length === 1) {
      const [marker] = visibleMarkers;
      map.jumpTo({
        center: [marker!.lng, marker!.lat],
        zoom: search.trim() ? 14 : selectedDivision === 'mmr' ? 9 : 13.5,
      });
    } else {
      map.fitBounds(
        [[markerBounds.minLng, markerBounds.minLat], [markerBounds.maxLng, markerBounds.maxLat]],
        { padding: 48, duration: 0, maxZoom: selectedDivision === 'mmr' ? 9 : 13.5 }
      );
    }

    markersRef.current = visibleMarkers.map((item) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.title = item.label;
      el.setAttribute('aria-label', `Select ${item.label} on map`);
      el.className = `h-3.5 w-3.5 rounded-full border-2 border-[#101820] shadow ${
        item.kind === 'Project'
          ? 'bg-[#E5A93C]'
          : item.kind === 'Demo Listing'
            ? 'bg-[#E45B62]'
            : item.kind === 'Published Listing'
              ? item.listing?.intent === 'rent' ? 'bg-[#4EA8DE]' : 'bg-[#19B887]'
            : item.kind === 'MMR Urban Local Body'
              ? 'bg-[#19B887]'
              : item.subLocalitySlug === 'kurla-east'
                ? 'bg-[#19B887]'
                : 'bg-[#4EA8DE]'
      }`;
      el.addEventListener('click', () => selectMapMarker(item));
      return new maplibre.Marker({ element: el }).setLngLat([item.lng, item.lat]).addTo(map);
    });

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
    };
  }, [mapEngineMode, search, selectMapMarker, selectedDivision, visibleMarkers]);

  const toggle3d = () => {
    const next = !is3d;
    is3dRef.current = next;
    setIs3d(next);
    mapRef.current?.easeTo({ pitch: next ? 55 : 0, bearing: next ? -18 : 0, duration: 650 });
  };

  // The fallback rescales to the current public references, either all MMR
  // town-centre points or the detailed Kurla pilot. It never implies boundaries.
  const bounds = (visibleMarkers.length ? visibleMarkers : MMR_MAP_MARKERS).reduce(
    (current, item) => ({
      minLat: Math.min(current.minLat, item.lat),
      maxLat: Math.max(current.maxLat, item.lat),
      minLng: Math.min(current.minLng, item.lng),
      maxLng: Math.max(current.maxLng, item.lng),
    }),
    { minLat: Infinity, maxLat: -Infinity, minLng: Infinity, maxLng: -Infinity }
  );
  const latPadding = (bounds.maxLat - bounds.minLat) * 0.08 || 0.01;
  const lngPadding = (bounds.maxLng - bounds.minLng) * 0.08 || 0.01;
  const minLat = bounds.minLat - latPadding;
  const maxLat = bounds.maxLat + latPadding;
  const minLng = bounds.minLng - lngPadding;
  const maxLng = bounds.maxLng + lngPadding;

  const projectCoord = (lat: number, lng: number) => {
    const x = ((lng - minLng) / (maxLng - minLng || 1)) * 600;
    const y = (1 - (lat - minLat) / (maxLat - minLat || 1)) * 300;
    return { x, y };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle>{selectedDivision === 'mmr' ? 'Mumbai, Navi Mumbai & MMR Map' : 'Kurla East & West Pilot Map'}</CardTitle>
              <Badge variant="info">
                {mapEngineMode === 'loading'
                  ? 'Loading geographic map…'
                  : mapEngineMode === 'maplibre'
                    ? `MapLibre GL ${is3d ? '3D' : '2D'}`
                    : 'Coordinate fallback'}
              </Badge>
            </div>
            <CardDescription>
              {selectedDivision === 'mmr'
                ? 'Search MMR places, project references, published sale and rental listings, or a six-digit PIN code. Civic points are approximate references, not municipal boundaries.'
                : 'Public place references for the BMC L Ward Kurla pilot; approximate listing masking is enforced.'}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['mmr', 'all', 'kurla-east', 'kurla-west'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => {
                  setLayerFilter('all');
                  onSelectDivision?.(div);
                }}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                  selectedDivision === div
                    ? 'bg-positive text-[#071310] border-positive font-semibold'
                    : 'bg-canvas text-text-secondary border-border hover:text-text-primary'
                }`}
              >
                {div === 'mmr' ? 'All MMR' : div === 'all' ? 'Kurla Pilot' : div === 'kurla-east' ? 'Kurla East' : 'Kurla West'}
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
          <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,1fr)_160px_180px] gap-2">
            <label className="relative block">
              <span className="sr-only">Search MMR place, project, road, or six-digit PIN code</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Mumbai, Navi Mumbai, project, PIN code…"
                className="w-full rounded-lg border border-border bg-canvas py-2 pl-9 pr-3 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-info/50"
              />
            </label>
            <label className="sr-only" htmlFor="map-intent-filter">Listing intent</label>
            <select id="map-intent-filter" value={intentFilter} onChange={(event) => setIntentFilter(event.target.value as typeof intentFilter)} className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-text-primary">
              <option value="all">Sale &amp; rental</option>
              <option value="buy">For sale</option>
              <option value="rent">For rent</option>
            </select>
            <label className="sr-only" htmlFor="map-category-filter">Property category</label>
            <select id="map-category-filter" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as typeof categoryFilter)} className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-text-primary">
              <option value="all">All property types</option>
              <option value="Land">Land</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'MMR Urban Local Body', 'Sub-Locality', 'Neighbourhood', 'Project', 'Published Listing', 'Transit / Civic', 'Demo Listing'] as const).map(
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
              <span>{loadingLiveData ? 'Loading live records…' : `${visibleMarkers.length} map result(s) · approximate public locations`}</span>
            </span>
          </div>

          {liveDataError ? (
            <p role="status" className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-text-secondary">
              Live projects or published listings could not be loaded: {liveDataError}
            </p>
          ) : null}

          <div
            ref={mapContainerRef}
            className={`h-80 w-full rounded-lg border border-border overflow-hidden ${mapEngineMode === 'svg-fallback' ? 'hidden' : ''}`}
            aria-label={selectedDivision === 'mmr' ? 'Interactive map of MMR urban local bodies' : 'Interactive map of Kurla East and Kurla West'}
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
                aria-label={selectedDivision === 'mmr' ? 'Approximate MMR urban local body town-centre map' : 'Kurla East and Kurla West 2D coordinate map'}
                className="w-full h-72 bg-[#0E151C] rounded border border-border/60"
              >
                {visibleMarkers.map((m) => {
                  const pt = projectCoord(m.lat, m.lng);
                  const isSelected = selectedMarker.id === m.id;
                  const fill =
                    m.kind === 'Project'
                      ? '#E5A93C'
                      : m.kind === 'Demo Listing'
                        ? '#E45B62'
                      : m.kind === 'Published Listing'
                        ? (m.listing?.intent === 'rent' ? '#4EA8DE' : '#19B887')
                      : m.kind === 'MMR Urban Local Body' || m.subLocalitySlug === 'kurla-east'
                          ? '#19B887'
                          : '#4EA8DE';
                  return (
                    <g
                      key={m.id}
                      onClick={() => selectMapMarker(m)}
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
            Basemap: OpenFreeMap · Map data © OpenStreetMap contributors · Town-centre points and Kurla places are approximate references only.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
            {visibleMarkers.length === 0 ? (
              <p className="rounded-lg border border-border bg-canvas/70 px-3 py-4 text-xs text-text-muted sm:col-span-2">
                No map results match. Search the full place name or a six-digit PIN attached to a published listing, or clear a filter.
              </p>
            ) : null}
            {visibleMarkers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMapMarker(m)}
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
                <p className="mt-0.5 text-[10px] text-text-muted">
                  {m.listing
                    ? `${m.listing.intent === 'buy' ? 'For sale' : 'For rent'} • ${m.listing.category}${m.postalCode ? ` • PIN ${m.postalCode}` : ''}`
                    : `${m.lat.toFixed(4)}° N, ${m.lng.toFixed(4)}° E`}
                </p>
                {m.listing ? (
                  <p className="text-[10px] font-medium text-text-secondary">
                    {m.listing.intent === 'rent'
                      ? `${formatInr(m.listing.monthlyRentAskingInr ?? m.listing.askingPriceInr, true)}/mo asking`
                      : `${formatInr(m.listing.askingPriceInr, true)} asking`}
                  </p>
                ) : null}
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
                {selectedMarker.kind} • {selectedMarker.areaLabel}
              </p>
            </div>
          </div>

          <p className="text-text-secondary leading-relaxed">{selectedMarker.detail}</p>

          {selectedMarker.sourceUrl ? (
            <a
              href={selectedMarker.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex text-info hover:underline"
            >
              Open public coordinate reference ↗
            </a>
          ) : null}

          <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1">
            <p className="text-[11px] text-text-muted">Approximate Public Coordinates</p>
            <p className="font-mono text-text-primary">
              {selectedMarker.lat.toFixed(4)}° N, {selectedMarker.lng.toFixed(4)}° E
            </p>
          </div>

          <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1">
            <p className="text-[11px] text-text-muted">Approved locality market observations</p>
            {selectedMarker.rateLabel ? <Badge variant="demo">{selectedMarker.rateLabel}</Badge> : null}
            {selectedObservations.length ? (
              <div className="space-y-2 pt-1">
                {selectedObservations.map((observation) => (
                  <div key={observation.id} className="border-t border-border pt-2 first:border-0 first:pt-0">
                    <p className="text-text-primary font-medium">
                      {observation.pricePerSqftInr != null
                        ? `${formatInr(observation.pricePerSqftInr)}/sq ft`
                        : `${formatInr(observation.monthlyRentPerSqftInr ?? 0)}/sq ft/month`}
                    </p>
                    <p className="text-text-secondary">
                      {observation.geoName} • {observation.category} • {observation.priceType.replaceAll('_', ' ')} • {observation.areaBasis.replaceAll('_', ' ')}
                    </p>
                    <p className="text-text-muted">{observation.observationDate} • n={observation.sampleCount} • {observation.sourceName}</p>
                  </div>
                ))}
              </div>
            ) : selectedMarker.rateLabel ? null : (
              <p className="pt-1 text-text-secondary">
                No approved rate observations for this exact locality yet. PIN search helps locate listings; it does not combine different neighbourhood rates.
              </p>
            )}
          </div>

          {selectedMarker.listing ? (
            <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1.5">
              <p className="text-[11px] text-text-muted">Published listing</p>
              <p className="text-text-primary font-medium">
                {selectedMarker.listing.intent === 'buy'
                  ? `${formatInr(selectedMarker.listing.askingPriceInr, true)} asking`
                  : `${formatInr(selectedMarker.listing.monthlyRentAskingInr ?? selectedMarker.listing.askingPriceInr, true)} monthly asking rent`}
              </p>
              <p className="text-text-secondary">
                {selectedMarker.listing.areaValue} {selectedMarker.listing.areaUnit} • {selectedMarker.listing.areaBasis.replaceAll('_', ' ')} area
              </p>
              <p className="text-text-secondary">
                {selectedMarker.postalCode ? `PIN ${selectedMarker.postalCode} • ` : ''}{selectedMarker.verificationStatus} • approximate locality marker
              </p>
              <Link
                to={`/properties/${selectedMarker.listing.id}`}
                className="mt-1 inline-flex items-center rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-panel"
              >
                Open listing
              </Link>
            </div>
          ) : null}

          {selectedMarker.kind === 'Project' && selectedMarker.verificationStatus ? (
            <div className="rounded-lg border border-border bg-canvas/70 p-3 space-y-1">
              <p className="text-[11px] text-text-muted">Project verification</p>
              <p className="text-text-primary capitalize">{selectedMarker.verificationStatus}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
