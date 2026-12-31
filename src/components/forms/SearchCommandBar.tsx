import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Compass, Layers, MapPin, Search, X } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { DEMO_LISTINGS, DEMO_LOCALITIES } from '@/services/demoData';
import { KURLA_BUILDING_PROJECTS, KURLA_GEO_HIERARCHY, KURLA_VERIFIED_ROADS } from '@/services/kurlaData';
import { APP_ROUTES } from '@/services/navigationService';
import { MMR_URBAN_LOCAL_BODIES } from '@/services/mmrCoverage';
import { Badge } from '@/components/common';

interface SearchResultItem {
  id: string;
  label: string;
  sublabel: string;
  kind: 'Sub-Locality' | 'Neighbourhood' | 'Road' | 'Project' | 'Listing' | 'Locality' | 'Route';
  to: string;
  isDemo?: boolean;
}

export function SearchCommandBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      return [
        {
          id: 'quick-ke',
          label: 'Kurla East',
          sublabel: 'BMC L Ward • Nehru Nagar, Kamgar Nagar, Qureshi Nagar, LTT',
          kind: 'Sub-Locality',
          to: '/localities/kurla-east',
        },
        {
          id: 'quick-kw',
          label: 'Kurla West',
          sublabel: 'BMC L Ward • LBS Marg, CST Road / SCLR, Bail Bazar, BKC Adjunct',
          kind: 'Sub-Locality',
          to: '/localities/kurla-west',
        },
        {
          id: 'quick-proj',
          label: 'Equinox Business Park',
          sublabel: 'Kurla West • Commercial Project Directory',
          kind: 'Project',
          to: '/localities/kurla-west#projects',
        },
        {
          id: 'quick-overview',
          label: 'Market Overview (Kurla East vs West)',
          sublabel: 'Searchable hierarchy & historical comparison',
          kind: 'Route',
          to: '/market-overview',
        },
      ];
    }

    const kurlaSubHits: SearchResultItem[] = KURLA_GEO_HIERARCHY.filter(
      (node) =>
        (node.level === 'sub_locality' || node.level === 'neighbourhood' || node.level === 'locality') &&
        (node.name.toLowerCase().includes(q) ||
          node.overview.toLowerCase().includes(q) ||
          (q.includes('kurla') && (node.parentSlug === 'kurla' || node.parentSlug === 'kurla-east' || node.parentSlug === 'kurla-west')))
    ).map((node) => ({
      id: `geo-${node.slug}`,
      label: node.name,
      sublabel:
        node.level === 'sub_locality'
          ? 'Kurla Pilot Sub-Locality (BMC L Ward)'
          : node.level === 'neighbourhood'
            ? `Verified Neighbourhood (${node.parentSlug === 'kurla-east' ? 'Kurla East' : 'Kurla West'})`
            : 'Mumbai Suburban Locality (L Ward)',
      kind: node.level === 'neighbourhood' ? 'Neighbourhood' : 'Sub-Locality',
      to:
        node.slug === 'kurla-east' || node.slug === 'kurla-west'
          ? `/localities/${node.slug}`
          : node.parentSlug === 'kurla-east'
            ? `/localities/kurla-east?focus=${node.slug}`
            : node.parentSlug === 'kurla-west'
              ? `/localities/kurla-west?focus=${node.slug}`
              : '/market-overview',
    }));

    const roadHits: SearchResultItem[] = KURLA_VERIFIED_ROADS.filter(
      (road) => road.name.toLowerCase().includes(q) || q.includes('kurla')
    ).map((road) => ({
      id: `road-${road.slug}`,
      label: road.name,
      sublabel: `${road.classification} • ${road.subLocalitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West'}`,
      kind: 'Road',
      to: `/localities/${road.subLocalitySlug}`,
    }));

    const projectHits: SearchResultItem[] = KURLA_BUILDING_PROJECTS.filter(
      (proj) =>
        proj.name.toLowerCase().includes(q) ||
        proj.roadName.toLowerCase().includes(q) ||
        proj.neighbourhoodName.toLowerCase().includes(q) ||
        q.includes('kurla')
    ).map((proj) => ({
      id: `proj-${proj.id}`,
      label: proj.name,
      sublabel: `${proj.category} • ${proj.roadName} (${proj.subLocalitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West'})`,
      kind: 'Project',
      to: `/localities/${proj.subLocalitySlug}#projects`,
    }));

    const otherLocalityHits: SearchResultItem[] = DEMO_LOCALITIES.filter(
      (loc) =>
        loc.slug !== 'kurla-east' &&
        loc.slug !== 'kurla-west' &&
        (loc.name.toLowerCase().includes(q) || loc.region.toLowerCase().includes(q))
    ).map((loc) => ({
      id: `mmr-loc-${loc.slug}`,
      label: loc.name,
      sublabel: `${loc.region} • MMR Locality`,
      kind: 'Locality',
      to: `/localities/${loc.slug}`,
      isDemo: true,
    }));

    const mmrAreaHits: SearchResultItem[] = MMR_URBAN_LOCAL_BODIES.filter(
      (place) => place.name.toLowerCase().includes(q) || place.kind.toLowerCase().includes(q)
    ).map((place) => ({
      id: `mmr-area-${place.slug}`,
      label: place.name,
      sublabel: `${place.kind} • MMRDA coverage directory; market data may be unavailable`,
      kind: 'Locality',
      to: '/#mmr-coverage',
    }));

    const listingHits: SearchResultItem[] = DEMO_LISTINGS.filter(
      (prop) =>
        prop.title.toLowerCase().includes(q) ||
        prop.localityName.toLowerCase().includes(q) ||
        prop.approxLocationLabel.toLowerCase().includes(q) ||
        prop.category.toLowerCase().includes(q)
    ).map((prop) => ({
      id: `prop-${prop.id}`,
      label: prop.title,
      sublabel: `${prop.localityName} • ${prop.category} • ${formatInr(prop.askingPriceInr, true)}`,
      kind: 'Listing',
      to: `/properties/${prop.id}`,
      isDemo: prop.isSyntheticDemo,
    }));

    const routeHits: SearchResultItem[] = APP_ROUTES.filter(
      (route) => route.label.toLowerCase().includes(q) || route.description.toLowerCase().includes(q)
    ).map((route) => ({
      id: `route-${route.id}`,
      label: route.label,
      sublabel: route.description,
      kind: 'Route',
      to: route.navPath,
    }));

    return [
      ...kurlaSubHits.slice(0, 5),
      ...projectHits.slice(0, 3),
      ...listingHits.slice(0, 3),
      ...roadHits.slice(0, 2),
      ...mmrAreaHits.slice(0, 4),
      ...otherLocalityHits.slice(0, 2),
      ...routeHits.slice(0, 2),
    ].slice(0, 14);
  }, [query]);

  const handleSelect = (to: string) => {
    setOpen(false);
    setQuery('');
    navigate(to);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="flex items-center rounded-lg border border-border-strong bg-canvas/90 px-3 h-9 focus-within:border-info transition-colors">
        <Search className="h-4 w-4 text-text-muted shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search Mumbai, Thane, Kurla, projects, roads… (/)"
          aria-label="Search MMR places, Kurla localities, projects, listings, and routes"
          className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="text-text-muted hover:text-text-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-panel px-1.5 py-0.5 text-[10px] font-mono text-text-muted">
            /
          </kbd>
        )}
      </div>

      {open ? (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-11 z-40 rounded-terminal border border-border-strong bg-panel shadow-dropdown overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2 text-[11px] text-text-muted">
            <span>Kurla &amp; MMR Hierarchy Search</span>
            <Badge variant="info">Verified Geo + Demo</Badge>
          </div>
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-text-secondary">
              No verified locality, road, project, or route matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-border/60">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.to)}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-panel-elevated transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.kind === 'Sub-Locality' || item.kind === 'Neighbourhood' || item.kind === 'Locality' ? (
                        <MapPin className="h-4 w-4 text-positive shrink-0" aria-hidden="true" />
                      ) : item.kind === 'Project' || item.kind === 'Listing' ? (
                        <Building2 className="h-4 w-4 text-info shrink-0" aria-hidden="true" />
                      ) : item.kind === 'Road' ? (
                        <Layers className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                      ) : (
                        <Compass className="h-4 w-4 text-text-secondary shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-medium text-text-primary truncate">{item.label}</p>
                          {item.isDemo ? <Badge variant="demo">DEMO</Badge> : null}
                        </div>
                        <p className="text-[11px] text-text-muted truncate">{item.sublabel}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-text-secondary shrink-0">
                      <span>{item.kind}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
