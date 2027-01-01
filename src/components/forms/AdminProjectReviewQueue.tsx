import { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { fetchAdminProjectReviewQueue, reviewProjectRecord, type AdminProjectReviewRecord } from '@/services/projectModerationService';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, ErrorState, Input } from '@/components/common';

interface ReviewDraft {
  reraRegistrationNo: string;
  evidenceUrl: string;
  evidenceNote: string;
}

export function AdminProjectReviewQueue({ isAdmin }: { isAdmin: boolean }) {
  const { pushToast } = useToast();
  const [projects, setProjects] = useState<AdminProjectReviewRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ReviewDraft>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    const result = await fetchAdminProjectReviewQueue();
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not load the project review queue.');
      return;
    }
    setProjects(result.projects);
    setDrafts((current) => {
      const next = { ...current };
      for (const project of result.projects) {
        if (!next[project.id]) {
          next[project.id] = {
            reraRegistrationNo: project.reraRegistrationNo ?? '',
            evidenceUrl: project.sourceUrl ?? project.reraVerificationUrl ?? '',
            evidenceNote: '',
          };
        }
      }
      return next;
    });
  }, [isAdmin]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const updateDraft = (projectId: string, key: keyof ReviewDraft, value: string) => {
    setDrafts((current) => ({
      ...current,
      [projectId]: { reraRegistrationNo: '', evidenceUrl: '', evidenceNote: '', ...current[projectId], [key]: value },
    }));
  };

  const review = async (project: AdminProjectReviewRecord, approve: boolean) => {
    const draft = drafts[project.id] ?? { reraRegistrationNo: '', evidenceUrl: '', evidenceNote: '' };
    if (!draft.evidenceNote.trim() || (approve && !draft.evidenceUrl.trim())) {
      pushToast({
        title: approve ? 'Add evidence URL and review note first' : 'Add a rejection note first',
        variant: 'warning',
      });
      return;
    }
    setActiveProjectId(project.id);
    const result = await reviewProjectRecord({
      projectId: project.id,
      approve,
      reraRegistrationNo: draft.reraRegistrationNo,
      evidenceUrl: draft.evidenceUrl,
      evidenceNote: draft.evidenceNote,
    });
    setActiveProjectId(null);
    pushToast({ title: result.message, variant: result.ok ? (approve ? 'success' : 'info') : 'error' });
    if (result.ok) await loadProjects();
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Project &amp; New Development Review</CardTitle>
          <CardDescription>
            Only verified projects appear as project pins. Review an authoritative source and record a note before approval.
          </CardDescription>
        </div>
        <Badge variant="info">MMR MAP</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {!isAdmin ? (
          <p className="text-xs text-text-muted">Sign in with a server-provisioned admin account to review project records.</p>
        ) : error ? (
          <ErrorState title="Project review queue could not be loaded" message={error} onRetry={() => void loadProjects()} />
        ) : loading ? (
          <p role="status" className="text-xs text-text-muted">Loading live project review records…</p>
        ) : projects.length === 0 ? (
          <p className="text-xs text-text-muted">No unverified project records are queued. Public project pins remain limited to verified database records.</p>
        ) : (
          projects.map((project) => {
            const draft = drafts[project.id] ?? { reraRegistrationNo: '', evidenceUrl: '', evidenceNote: '' };
            const busy = activeProjectId === project.id;
            return (
              <div key={project.id} className="space-y-3 rounded-lg border border-border bg-canvas/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-text-primary">{project.name}</p>
                    <p className="text-[11px] text-text-muted">{project.localityName}{project.developerName ? ` · ${project.developerName}` : ''}</p>
                    {project.verificationEvidenceNote ? <p className="mt-1 text-[11px] text-text-secondary">Existing note: {project.verificationEvidenceNote}</p> : null}
                    {project.sourceUrl ? <a className="mt-1 inline-flex items-center gap-1 text-[11px] text-info hover:underline" href={project.sourceUrl} target="_blank" rel="noreferrer">Open submitted project source <ExternalLink className="h-3 w-3" aria-hidden="true" /></a> : null}
                  </div>
                  <Badge variant="warning">{project.verificationStatus}{project.isPublicLandmark ? ' · landmark' : ''}</Badge>
                </div>
                <div className="grid gap-2 md:grid-cols-3">
                  <Input
                    label="MahaRERA registration (if applicable)"
                    value={draft.reraRegistrationNo}
                    onChange={(event) => updateDraft(project.id, 'reraRegistrationNo', event.target.value)}
                    disabled={busy}
                  />
                  <Input
                    label="Official evidence URL"
                    type="url"
                    value={draft.evidenceUrl}
                    onChange={(event) => updateDraft(project.id, 'evidenceUrl', event.target.value)}
                    hint="Required to approve; verify the source before submission."
                    disabled={busy}
                  />
                  <Input
                    label="Review note"
                    value={draft.evidenceNote}
                    onChange={(event) => updateDraft(project.id, 'evidenceNote', event.target.value)}
                    hint="Record what was checked. Required for either decision."
                    disabled={busy}
                  />
                </div>
                {draft.evidenceUrl.trim() ? (
                  <a className="inline-flex items-center gap-1 text-xs text-info hover:underline" href={draft.evidenceUrl} target="_blank" rel="noreferrer">
                    Open evidence source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
                <div className="flex justify-end gap-2">
                  <Button variant="danger" size="sm" disabled={busy || !draft.evidenceNote.trim()} onClick={() => void review(project, false)}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                  </Button>
                  <Button variant="primary" size="sm" disabled={busy || !draft.evidenceNote.trim() || !draft.evidenceUrl.trim()} loading={busy} onClick={() => void review(project, true)}>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> Verify project
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
