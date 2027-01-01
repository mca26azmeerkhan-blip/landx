import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, HardHat, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  SectionHeader,
  Select,
} from '@/components/common';
import { RoleBoundaryBanner } from '@/components/investment/RoleBoundaryBanner';
import { ProjectDirectoryPanel } from '@/components/marketplace/ProjectDirectoryPanel';
import {
  fetchOwnBuilderProjectSubmissions,
  fetchProjectGeoOptions,
  submitBuilderProject,
  type BuilderProjectSubmissionRecord,
  type ProjectGeoOption,
} from '@/services/projectModerationService';
import type { PropertyCategory } from '@/types/market';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Awaiting admin review',
  verified: 'Verified and published',
  rejected: 'Needs correction',
  unverified: 'Awaiting evidence',
};

export function BuilderPortalPage() {
  const { isConfigured, authUser, hasRole, builderRequestStatus, requestSellerRole } = useAuth();
  const { pushToast } = useToast();
  const isVerifiedBuilder = hasRole('builder') || hasRole('admin');

  const [companyName, setCompanyName] = useState('');
  const [reraNo, setReraNo] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [submittingRoleRequest, setSubmittingRoleRequest] = useState(false);

  const [geographies, setGeographies] = useState<ProjectGeoOption[]>([]);
  const [submissions, setSubmissions] = useState<BuilderProjectSubmissionRecord[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [developerName, setDeveloperName] = useState('');
  const [geographyId, setGeographyId] = useState('');
  const [category, setCategory] = useState<PropertyCategory>('Residential');
  const [projectReraNo, setProjectReraNo] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [projectEvidenceNote, setProjectEvidenceNote] = useState('');

  const loadBuilderData = useCallback(async () => {
    if (!authUser || !isVerifiedBuilder) return;
    setLoadingData(true);
    setDataError(null);
    const [geoResult, projectResult] = await Promise.all([
      fetchProjectGeoOptions(),
      fetchOwnBuilderProjectSubmissions(authUser.id),
    ]);
    setLoadingData(false);
    if (!geoResult.ok || !projectResult.ok) {
      setDataError(geoResult.error ?? projectResult.error ?? 'Could not load the live builder workspace.');
      return;
    }
    setGeographies(geoResult.geographies.filter((geo) => geo.slug !== 'mmr'));
    setSubmissions(projectResult.projects);
    setGeographyId((current) => current || geoResult.geographies.find((geo) => geo.slug === 'kurla-east')?.id || geoResult.geographies[0]?.id || '');
  }, [authUser, isVerifiedBuilder]);

  useEffect(() => {
    void loadBuilderData();
  }, [loadBuilderData]);

  const handleRequestBuilder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isConfigured || !authUser) return;
    setSubmittingRoleRequest(true);
    const result = await requestSellerRole({
      requestedRole: 'builder',
      organizationName: companyName,
      reraRegistrationNo: reraNo,
      evidenceNotes,
    });
    setSubmittingRoleRequest(false);
    pushToast({
      title: result.ok ? 'Builder verification submitted' : 'Submission failed',
      description: result.message,
      variant: result.ok ? 'success' : 'error',
    });
  };

  const handleProjectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authUser) return;
    setSavingProject(true);
    const result = await submitBuilderProject({
      userId: authUser.id,
      geographyId,
      name: projectName,
      developerName,
      category,
      reraRegistrationNo: projectReraNo,
      evidenceUrl,
      evidenceNote: projectEvidenceNote,
    });
    setSavingProject(false);
    pushToast({ title: result.ok ? 'Project submitted' : 'Could not submit project', description: result.message, variant: result.ok ? 'success' : 'error' });
    if (result.ok) {
      setProjectName('');
      setProjectReraNo('');
      setEvidenceUrl('');
      setProjectEvidenceNote('');
      await loadBuilderData();
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Builder Portal"
        subtitle="Submit source-backed projects, track admin verification, and publish verified developments to the live directory."
      />

      <RoleBoundaryBanner
        requiredRole="Builder / Developer (Admin-Verified)"
        currentRole={isVerifiedBuilder ? 'builder' : 'buyer_investor'}
        explanation="New builder accounts begin with buyer access. An admin must verify the company before project submissions can enter the review queue."
      />

      {!isVerifiedBuilder ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Request Builder Verification</CardTitle>
              <CardDescription>
                Current status: <Badge variant="warning">{builderRequestStatus}</Badge>. Builder access is reviewed by an admin.
              </CardDescription>
            </div>
            <HardHat className="h-4 w-4 text-warning" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequestBuilder} className="max-w-xl space-y-3">
              <Input
                label="Developer legal entity"
                placeholder="Registered company or partnership name"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                required
              />
              <Input
                label="MahaRERA registration number (if applicable)"
                placeholder="P518…"
                value={reraNo}
                onChange={(event) => setReraNo(event.target.value)}
              />
              <Input
                label="Evidence for company verification"
                value={evidenceNotes}
                onChange={(event) => setEvidenceNotes(event.target.value)}
                hint="Name the official company and authorization records the admin should check."
                required
              />
              <Button type="submit" variant="primary" loading={submittingRoleRequest} disabled={!isConfigured || !authUser || builderRequestStatus === 'pending'}>
                {builderRequestStatus === 'pending' ? 'Verification request is pending' : 'Request builder access'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Submit a project</CardTitle>
                <CardDescription>Submissions are private to you and admins until the evidence is reviewed. Verified projects publish to the live directory.</CardDescription>
              </div>
              <Plus className="h-4 w-4 text-positive" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              {!isConfigured || !authUser ? (
                <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">Sign in to the connected Supabase project to submit a live project.</p>
              ) : dataError ? (
                <ErrorState title="Builder workspace could not load" message={dataError} onRetry={() => void loadBuilderData()} />
              ) : (
                <form onSubmit={handleProjectSubmit} className="grid gap-3 md:grid-cols-2">
                  <Input label="Project / development name" value={projectName} onChange={(event) => setProjectName(event.target.value)} required />
                  <Input label="Developer legal entity" value={developerName} onChange={(event) => setDeveloperName(event.target.value)} required />
                  <Select
                    label="Area"
                    value={geographyId}
                    onChange={(event) => setGeographyId(event.target.value)}
                    options={geographies.map((geo) => ({ value: geo.id, label: geo.name }))}
                    disabled={loadingData || geographies.length === 0}
                  />
                  <Select
                    label="Asset type"
                    value={category}
                    onChange={(event) => setCategory(event.target.value as PropertyCategory)}
                    options={[
                      { value: 'Residential', label: 'Residential' },
                      { value: 'Commercial', label: 'Commercial' },
                      { value: 'Land', label: 'Land / plot' },
                    ]}
                  />
                  <Input label="MahaRERA number (if applicable)" value={projectReraNo} onChange={(event) => setProjectReraNo(event.target.value)} />
                  <Input label="Official evidence URL" type="url" value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} hint="HTTPS link to MahaRERA or another authoritative project record." required />
                  <div className="md:col-span-2">
                    <Input label="What the source confirms" value={projectEvidenceNote} onChange={(event) => setProjectEvidenceNote(event.target.value)} hint="For example: registration, promoter, project name, and location match." required />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
                    <p className="max-w-2xl text-[11px] text-text-muted">This submits project identity only. Unit prices and registered sale observations are separate data and do not get inferred from project registration.</p>
                    <Button type="submit" variant="primary" loading={savingProject} disabled={loadingData || geographies.length === 0}>
                      Submit for admin review
                    </Button>
                  </div>
                </form>
              )}
              <div className="mt-3 border-t border-border pt-3 text-xs">
                <Link to="/owner" className="font-medium text-info hover:underline">Manage unit and plot listings →</Link>
                <span className="ml-2 text-text-muted">Listing drafts are reviewed separately from project records.</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>My project submissions</CardTitle>
                <CardDescription>Live status from Supabase. Only verified projects appear to the public.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => void loadBuilderData()} disabled={loadingData}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {dataError ? (
                <ErrorState title="Project submissions could not load" message={dataError} onRetry={() => void loadBuilderData()} />
              ) : loadingData ? (
                <p role="status" className="text-xs text-text-secondary">Loading your live project submissions…</p>
              ) : submissions.length === 0 ? (
                <p className="rounded-lg border border-border bg-canvas/70 p-3 text-xs text-text-secondary">No project submissions yet. Submit one above to start the builder review pipeline.</p>
              ) : submissions.map((project) => (
                <article key={project.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-canvas/70 p-3">
                  <div>
                    <p className="text-xs font-semibold text-text-primary">{project.name}</p>
                    <p className="mt-1 text-[11px] text-text-secondary">{project.developerName ?? 'Developer not recorded'} · {project.localityName} · {project.category}</p>
                    {project.reraRegistrationNo && <p className="mt-1 text-[11px] text-text-muted">MahaRERA: {project.reraRegistrationNo}</p>}
                    <p className="mt-1 text-[11px] text-text-muted">Submitted {new Date(project.createdAt).toLocaleDateString()}</p>
                  </div>
                  <Badge variant={project.verificationStatus === 'verified' ? 'positive' : project.verificationStatus === 'rejected' ? 'negative' : 'warning'}>
                    {STATUS_LABELS[project.verificationStatus] ?? project.verificationStatus}
                  </Badge>
                </article>
              ))}
              <a href="https://maharera.mahaonline.gov.in" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-info hover:underline">
                Open MahaRERA source <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </CardContent>
          </Card>
        </>
      )}

      <ProjectDirectoryPanel />
    </div>
  );
}
