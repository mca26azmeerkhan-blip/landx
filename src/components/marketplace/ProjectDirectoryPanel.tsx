import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, ErrorState, Input, Select } from '@/components/common';
import { fetchVerifiedProjectDirectory, type ProjectDirectoryRecord } from '@/services/projectModerationService';
import type { PropertyCategory } from '@/types/market';

export function ProjectDirectoryPanel({
  defaultSubLocality = 'all',
}: {
  defaultSubLocality?: 'all' | 'kurla-east' | 'kurla-west';
}) {
  const [projects, setProjects] = useState<ProjectDirectoryRecord[]>([]);
  const [search, setSearch] = useState('');
  const [subLocality, setSubLocality] = useState<'all' | 'kurla-east' | 'kurla-west'>(defaultSubLocality);
  const [category, setCategory] = useState<'all' | PropertyCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    const result = await fetchVerifiedProjectDirectory();
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not load verified projects from Supabase.');
      return;
    }
    setError(null);
    setProjects(result.projects);
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const localityOptions = useMemo(() => {
    const options = new Map<string, string>([
      ['kurla-east', 'Kurla East'],
      ['kurla-west', 'Kurla West'],
    ]);
    for (const project of projects) options.set(project.localitySlug, project.localityName);
    return [
      { value: 'all', label: 'All MMR areas' },
      ...[...options.entries()].filter(([slug]) => slug).map(([value, label]) => ({ value, label })),
    ];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      if (subLocality !== 'all' && project.localitySlug !== subLocality) return false;
      if (category !== 'all' && project.category !== category) return false;
      if (!query) return true;
      return `${project.name} ${project.localityName} ${project.developerName ?? ''} ${project.reraRegistrationNo ?? ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [category, projects, search, subLocality]);

  return (
    <Card id="projects">
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>Verified Project Directory</CardTitle>
            <Badge variant="positive">Live Supabase Data</Badge>
          </div>
          <CardDescription>
            Only projects with an admin-verified evidence link appear here. Builder submissions stay private until approved.
          </CardDescription>
        </div>
        <Building2 className="h-4 w-4 text-info" aria-hidden="true" />
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Search verified projects"
            placeholder="Project, developer, locality, RERA…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            label="Kurla Division"
            value={subLocality}
            onChange={(event) => setSubLocality(event.target.value as 'all' | 'kurla-east' | 'kurla-west')}
            options={localityOptions}
          />
          <Select
            label="Category"
            value={category}
            onChange={(event) => setCategory(event.target.value as 'all' | PropertyCategory)}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'Residential', label: 'Residential' },
              { value: 'Commercial', label: 'Commercial' },
              { value: 'Land', label: 'Land / Plot' },
            ]}
          />
        </div>

        {loading ? (
          <p role="status" className="text-xs text-text-secondary">Loading verified project records…</p>
        ) : error ? (
          <ErrorState title="Live project directory unavailable" message={error} onRetry={() => void loadProjects()} />
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            compact
            icon={<ShieldCheck className="h-5 w-5 text-info" aria-hidden="true" />}
            title={projects.length === 0 ? 'No verified project records yet' : 'No project matches this filter'}
            description={projects.length === 0
              ? 'The live database has no admin-approved projects. Submit a real project through the Builder Portal and verify its official evidence in Admin Dashboard; unreviewed reference entries are not shown as verified.'
              : 'Change the search or filters to see other verified projects.'}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredProjects.map((project) => {
              const specs = project.specs;
              return (
                <article key={project.id} className="rounded-lg border border-border bg-canvas/75 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary">{project.name}</h3>
                      <p className="mt-1 text-[11px] text-text-secondary inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-positive" aria-hidden="true" />
                        {project.localityName}
                      </p>
                    </div>
                    <Badge variant="positive">Verified</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="info">{project.category}</Badge>
                    {typeof specs.developmentType === 'string' && <Badge variant="neutral">{specs.developmentType}</Badge>}
                  </div>
                  <div className="space-y-1 text-xs text-text-secondary">
                    <p><strong className="text-text-primary">Developer:</strong> {project.developerName ?? 'Not recorded'}</p>
                    <p><strong className="text-text-primary">MahaRERA:</strong> {project.reraRegistrationNo ?? 'Not applicable / not supplied'}</p>
                    {typeof specs.occupancyStatus === 'string' && <p><strong className="text-text-primary">Status:</strong> {specs.occupancyStatus}</p>}
                  </div>
                  {project.verificationEvidenceNote && (
                    <p className="rounded border border-border bg-panel p-2.5 text-[11px] text-text-muted">{project.verificationEvidenceNote}</p>
                  )}
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-[11px]">
                    <span className="text-text-muted">Project record · live database</span>
                    {project.sourceUrl || project.reraVerificationUrl ? (
                      <a href={project.sourceUrl ?? project.reraVerificationUrl ?? undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-info hover:underline">
                        Official source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : <span className="text-text-muted">No public evidence link</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-xs">
          <span className="text-text-muted">{loading || error ? '—' : filteredProjects.length} verified project(s) in this view</span>
          <Link to="/builder" className="font-medium text-info hover:underline">Submit a project for review →</Link>
        </div>
      </CardContent>
    </Card>
  );
}
