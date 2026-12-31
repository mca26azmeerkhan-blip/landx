import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, MapPin, ShieldAlert } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { KURLA_BUILDING_PROJECTS } from '@/services/kurlaData';
import { DEMO_LISTINGS } from '@/services/demoData';
import type { PropertyCategory } from '@/types/market';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from '@/components/common';

export function ProjectDirectoryPanel({
  defaultSubLocality = 'all',
}: {
  defaultSubLocality?: 'all' | 'kurla-east' | 'kurla-west';
}) {
  const { showDemoShowcase } = useMarketObservations();
  const [search, setSearch] = useState('');
  const [subLocality, setSubLocality] = useState<'all' | 'kurla-east' | 'kurla-west'>(
    defaultSubLocality
  );
  const [category, setCategory] = useState<'all' | PropertyCategory>('all');

  const projects = KURLA_BUILDING_PROJECTS.filter((proj) => {
    if (subLocality !== 'all' && proj.subLocalitySlug !== subLocality) return false;
    if (category !== 'all' && proj.category !== category) return false;
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${proj.name} ${proj.roadName} ${proj.neighbourhoodName} ${proj.developerName ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <Card id="projects">
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>Kurla Building &amp; Project Directory</CardTitle>
            <Badge variant="neutral">Verified Spatial References Only</Badge>
          </div>
          <CardDescription>
            Public project and complex directory. Buildings are never marked verified without attached MahaRERA or title evidence.
          </CardDescription>
        </div>
        <Building2 className="h-4 w-4 text-info" aria-hidden="true" />
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Search buildings / roads"
            placeholder="Equinox, Kohinoor, Phoenix, LBS Marg…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Kurla Division"
            value={subLocality}
            onChange={(e) =>
              setSubLocality(e.target.value as 'all' | 'kurla-east' | 'kurla-west')
            }
            options={[
              { value: 'all', label: 'Kurla East & Kurla West' },
              { value: 'kurla-east', label: 'Kurla East' },
              { value: 'kurla-west', label: 'Kurla West' },
            ]}
          />
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | PropertyCategory)}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'Residential', label: 'Residential' },
              { value: 'Commercial', label: 'Commercial' },
              { value: 'Land', label: 'Land' },
            ]}
          />
        </div>

        {projects.length === 0 ? (
          <EmptyState
            compact
            title="No project matched your filter"
            description="Adjust the division or search filter. LANDX never invents unverified building names."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj) => {
              const relatedDemoListings = showDemoShowcase
                ? DEMO_LISTINGS.filter((l) => l.projectId === proj.id)
                : [];

              return (
                <div
                  key={proj.id}
                  className="rounded-lg border border-border bg-canvas/75 p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-text-primary">{proj.name}</h3>
                        <p className="mt-0.5 text-[11px] text-text-secondary flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-positive shrink-0" aria-hidden="true" />
                          <span>
                            {proj.roadName} •{' '}
                            {proj.subLocalitySlug === 'kurla-east' ? 'Kurla East' : 'Kurla West'}
                          </span>
                        </p>
                      </div>
                      <Badge variant={proj.verificationStatus === 'pending' ? 'warning' : 'neutral'}>
                        {proj.verificationStatus}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="info">{proj.category}</Badge>
                      <Badge variant="neutral">{proj.specs.developmentType}</Badge>
                    </div>

                    <div className="text-xs text-text-secondary space-y-1">
                      <p>
                        <strong className="text-text-primary">Developer / Entity:</strong>{' '}
                        {proj.developerName ?? 'Public Reference'}
                      </p>
                      <p>
                        <strong className="text-text-primary">Occupancy:</strong>{' '}
                        {proj.specs.occupancyStatus}
                      </p>
                      <p>
                        <strong className="text-text-primary">MahaRERA:</strong>{' '}
                        {proj.reraNumber ?? 'Not attached — verify directly on MahaRERA'}
                      </p>
                    </div>

                    <div className="flex items-start gap-2 rounded border border-border bg-panel p-2.5 text-[11px] text-text-muted">
                      <ShieldAlert className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{proj.verificationEvidenceNote}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                    {relatedDemoListings.length > 0 ? (
                      <Link
                        to={`/properties/${relatedDemoListings[0]!.id}`}
                        className="inline-flex items-center gap-1.5 text-info hover:underline"
                      >
                        <span>
                          {relatedDemoListings.length} Demo Unit (
                          {formatInr(relatedDemoListings[0]!.askingPriceInr, true)})
                        </span>
                        <Badge variant="demo">DEMO</Badge>
                      </Link>
                    ) : (
                      <span className="text-[11px] text-text-muted">
                        Asking / Rental Units: Insufficient Data
                      </span>
                    )}

                    <a
                      href={proj.reraPortalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-text-secondary hover:text-text-primary"
                    >
                      <span>MahaRERA Portal</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
