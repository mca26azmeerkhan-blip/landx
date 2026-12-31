import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  DatabaseZap,
  FileCheck2,
  Globe,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { useAuth, type SellerRoleRequestRecord } from '@/hooks/useAuth';
import { useMarketObservations } from '@/hooks/useMarketObservations';
import { useToast } from '@/hooks/useToast';
import { adminReviewRoleRequestDb, fetchAllPendingRoleRequests } from '@/services/authService';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import {
  adminReviewPropertyListing,
  fetchSellerOrAdminListingsFromDb,
} from '@/services/marketplaceDbService';
import type { DataSourceSpec } from '@/types/kurla';
import type { PropertyListing } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  SectionHeader,
  StatTile,
  type DataTableColumn,
} from '@/components/common';
import { AdminCsvImportPanel } from '@/components/forms/AdminCsvImportPanel';
import { AdminHpiReviewQueue } from '@/components/forms/AdminHpiReviewQueue';
import { RoleBoundaryBanner } from '@/components/investment/RoleBoundaryBanner';

export function AdminDashboardPage() {
  const { isConfigured, authUser, hasRole } = useAuth();
  const { pendingObservations, verifiedObservations, importJobs, persistenceMode } =
    useMarketObservations();
  const { pushToast } = useToast();

  const isAdmin = hasRole('admin');
  const [roleRequests, setRoleRequests] = useState<SellerRoleRequestRecord[]>([]);
  const [reviewListings, setReviewListings] = useState<PropertyListing[]>([]);

  const loadGovernanceQueues = useCallback(async () => {
    if (!isConfigured || !authUser || !isAdmin) return;
    const [reqs, propsRes] = await Promise.all([
      fetchAllPendingRoleRequests(),
      fetchSellerOrAdminListingsFromDb({ userId: authUser.id, isAdmin: true }),
    ]);
    setRoleRequests(reqs);
    if (propsRes.ok) {
      setReviewListings(propsRes.listings);
    }
  }, [authUser, isAdmin, isConfigured]);

  useEffect(() => {
    void loadGovernanceQueues();
  }, [loadGovernanceQueues]);

  const sourceColumns: DataTableColumn<DataSourceSpec>[] = [
    {
      key: 'name',
      header: 'Source & Coverage',
      render: (r) => (
        <div className="space-y-0.5 max-w-xs">
          <div className="font-semibold text-text-primary">{r.name}</div>
          <div className="text-[11px] text-text-muted">{r.geographicCoverage}</div>
        </div>
      ),
    },
    {
      key: 'api',
      header: 'Access & API Availability',
      render: (r) => (
        <div className="text-xs text-text-secondary max-w-xs space-y-0.5">
          <p>{r.apiAvailability}</p>
          <p className="text-[11px] text-text-muted">{r.accessMethod}</p>
        </div>
      ),
    },
    {
      key: 'license',
      header: 'Licence & Limitations',
      render: (r) => (
        <div className="text-xs text-text-secondary max-w-sm space-y-0.5">
          <p>{r.licenseRestrictions}</p>
          <p className="text-[11px] text-warning">{r.limitations}</p>
        </div>
      ),
    },
    {
      key: 'freq',
      header: 'Update Cadence',
      render: (r) => <span className="text-xs text-text-secondary">{r.updateFrequency}</span>,
    },
    {
      key: 'status',
      header: 'Integration',
      align: 'right',
      render: (r) => (
        <Badge
          variant={
            r.integrationStatus === 'Manual CSV Ready'
              ? 'positive'
              : r.integrationStatus === 'Commercial License Required'
                ? 'warning'
                : 'neutral'
          }
        >
          {r.integrationStatus}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Admin Dashboard — Data Ingestion & Governance"
        subtitle="Import CSV market observations, approve verification queues, moderate listings, and audit seller role requests."
        actions={
          <Badge variant={persistenceMode === 'supabase' ? 'positive' : 'warning'}>
            {persistenceMode === 'supabase' ? 'Supabase DB Persistence' : 'Local Session Preview'}
          </Badge>
        }
      />

      <RoleBoundaryBanner
        requiredRole="Platform Admin (Server-Provisioned Only)"
        currentRole={isAdmin ? 'admin' : 'buyer_investor'}
        explanation="Admin permissions cannot be granted via registration or UI toggles. In live Supabase mode, all approval RPCs enforce auth_has_role('admin') inside PostgreSQL."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile
          label="Pending Observations"
          value={String(pendingObservations.length)}
          badgeText="QUEUE"
          badgeVariant={pendingObservations.length > 0 ? 'warning' : 'neutral'}
          meta="Staged CSV & manual entries awaiting review"
          icon={<FileCheck2 className="h-3.5 w-3.5 text-warning" aria-hidden="true" />}
        />
        <StatTile
          label="Verified Observations"
          value={String(verifiedObservations.length)}
          badgeText="NON-SYNTHETIC"
          badgeVariant="positive"
          meta="Excluded from synthetic_demo showcase"
          icon={<ShieldCheck className="h-3.5 w-3.5 text-positive" aria-hidden="true" />}
        />
        <StatTile
          label="Pending Seller Requests"
          value={String(roleRequests.filter((r) => r.status === 'pending').length)}
          badgeText="RBAC"
          badgeVariant="info"
          meta={`${reviewListings.filter((l) => l.listingStatus === 'submitted').length} property review(s)`}
          icon={<Users className="h-3.5 w-3.5 text-info" aria-hidden="true" />}
        />
        <StatTile
          label="CSV Import Jobs"
          value={String(importJobs.length)}
          badgeText="PROVENANCE"
          badgeVariant="neutral"
          meta="Tracked with accepted/rejected row audit"
          icon={<DatabaseZap className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />}
        />
      </div>

      {/* Interactive Admin CSV Import & Manual Verification Workflow */}
      <AdminCsvImportPanel />
      <AdminHpiReviewQueue isAdmin={isAdmin} />

      {/* Live Seller Role Requests & Property Moderation Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Owner &amp; Builder Verification Queue</CardTitle>
              <CardDescription>
                Approve or reject role elevations via <code>fn_admin_review_role_request</code>.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {roleRequests.length === 0 ? (
              <p className="text-text-muted">
                No role verification requests queued (requires live Supabase Admin session).
              </p>
            ) : (
              roleRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/70 p-3"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-text-primary">{req.organizationName || 'Applicant'}</span>
                      <Badge variant="info">{req.requestedRole}</Badge>
                      <Badge variant={req.status === 'approved' ? 'positive' : req.status === 'rejected' ? 'negative' : 'warning'}>
                        {req.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-text-muted">{req.evidenceNotes}</p>
                  </div>
                  {req.status === 'pending' ? (
                    <div className="flex gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={async () => {
                          const r = await adminReviewRoleRequestDb(req.id, true);
                          pushToast({ title: r.message, variant: r.ok ? 'success' : 'error' });
                          await loadGovernanceQueues();
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          const r = await adminReviewRoleRequestDb(req.id, false, 'Insufficient verification evidence');
                          pushToast({ title: r.message, variant: r.ok ? 'info' : 'error' });
                          await loadGovernanceQueues();
                        }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Property Listing Moderation Queue</CardTitle>
              <CardDescription>
                Approve &amp; publish or reject submitted listings via <code>fn_admin_review_property</code>.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {reviewListings.length === 0 ? (
              <p className="text-text-muted">
                No database listings pending review (requires live Supabase Admin session).
              </p>
            ) : (
              reviewListings.map((prop) => (
                <div
                  key={prop.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/70 p-3"
                >
                  <div>
                    <p className="font-semibold text-text-primary">{prop.title}</p>
                    <p className="text-[11px] text-text-muted">
                      {prop.localityName} • {formatInr(prop.askingPriceInr, true)} • {prop.listingStatus}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {prop.listingStatus !== 'published' ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={async () => {
                          const r = await adminReviewPropertyListing(prop.id, 'published', 'Approved by Admin');
                          pushToast({ title: r.message, variant: r.ok ? 'success' : 'error' });
                          await loadGovernanceQueues();
                        }}
                      >
                        Publish
                      </Button>
                    ) : null}
                    {prop.listingStatus !== 'rejected' ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          const r = await adminReviewPropertyListing(prop.id, 'rejected', 'Verification check failed');
                          pushToast({ title: r.message, variant: r.ok ? 'info' : 'error' });
                          await loadGovernanceQueues();
                        }}
                      >
                        Reject
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Researched Source Availability Table */}
      <Card>
        <CardHeader>
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Real Estate Data Source Research &amp; Availability Audit</CardTitle>
              <Globe className="h-4 w-4 text-info" aria-hidden="true" />
            </div>
            <CardDescription>
              Honest assessment of official portals, API availability, licensing constraints, and manual CSV provenance.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={sourceColumns}
            data={DATA_SOURCES_CATALOG}
            rowKey={(r) => r.code}
            caption="Data source availability and licensing audit"
          />
        </CardContent>
      </Card>
    </div>
  );
}
