import { useEffect, useState } from 'react';
import { BookmarkCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatArea, formatAreaBasis, formatInr } from '@/lib/formatters';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { useToast } from '@/hooks/useToast';
import { fetchPublishedPropertiesFromDb } from '@/services/marketplaceDbService';
import {
  fetchSavedComparisonsInDb,
  saveComparisonInDb,
  type DbSavedComparisonRecord,
} from '@/services/workspaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyListing } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  SectionHeader,
} from '@/components/common';

export function PropertyComparisonPage() {
  const { isConfigured, authUser } = useAuth();
  const { comparePropertyIds, toggleCompareProperty } = useWorkspaceSession();
  const { pushToast } = useToast();

  const [dbListings, setDbListings] = useState<PropertyListing[]>([]);
  const [savedComparisons, setSavedComparisons] = useState<DbSavedComparisonRecord[]>([]);
  const [compTitle, setCompTitle] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    void fetchPublishedPropertiesFromDb(DEFAULT_PROPERTY_FILTERS).then((res) => {
      if (res.ok) setDbListings(res.listings);
    });
    if (authUser) {
      void fetchSavedComparisonsInDb(authUser.id).then(setSavedComparisons);
    }
  }, [authUser, isConfigured]);

  const compared = dbListings.filter((item) => comparePropertyIds.includes(item.id));

  const handleSaveComparison = async () => {
    if (!isConfigured || !authUser) {
      pushToast({
        title: 'Live Supabase Auth required',
        description: 'Sign in with a connected Supabase account to save comparisons.',
        variant: 'warning',
      });
      return;
    }
    setSaving(true);
    const res = await saveComparisonInDb(authUser.id, compTitle, comparePropertyIds);
    setSaving(false);
    pushToast({
      title: res.ok ? 'Comparison saved' : 'Could not save',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });
    if (res.ok) {
      setCompTitle('');
      setSavedComparisons(await fetchSavedComparisonsInDb(authUser.id));
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Property Comparison"
        subtitle="Compare up to three properties across normalized area basis, indicative yield, verification, and risks."
        actions={
          <Link to="/marketplace">
            <Button variant="outline" size="sm">
              Select Listings
            </Button>
          </Link>
        }
      />

      {compared.length === 0 ? (
        <EmptyState
          title="No properties in comparison tray"
          description="Select up to three properties from the Marketplace to compare pricing, area basis, and risk factors."
          action={
            <Link to="/marketplace">
              <Button variant="primary">Browse Marketplace</Button>
            </Link>
          }
        />
      ) : (
        <>
          <Card padding="none" className="overflow-x-auto">
            <CardHeader className="px-5 pt-5 pb-3 mb-0 border-b border-border">
              <CardTitle>Side-by-Side Comparison ({compared.length}/3)</CardTitle>
              <Badge variant="neutral">No misleading winner badge shown</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border bg-panel-elevated/60">
                    <th className="p-3.5 text-text-muted font-semibold w-48">Metric</th>
                    {compared.map((prop) => (
                      <th key={prop.id} className="p-3.5 text-text-primary font-semibold min-w-52">
                        <div className="flex items-start justify-between gap-2">
                          <Link to={`/properties/${prop.id}`} className="hover:text-positive">
                            {prop.title}
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleCompareProperty(prop.id)}
                            aria-label={`Remove ${prop.title} from comparison`}
                            className="rounded p-1 text-text-muted hover:bg-panel hover:text-text-primary"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="p-3.5 text-text-secondary">Category / Locality</td>
                    {compared.map((p) => (
                      <td key={p.id} className="p-3.5">
                        {p.category} • {p.localityName} ({p.region})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 text-text-secondary">Asking Price</td>
                    {compared.map((p) => (
                      <td key={p.id} className="p-3.5 font-semibold tabular-nums-strict">
                        {formatInr(p.askingPriceInr, true)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 text-text-secondary">Rate per sq ft</td>
                    {compared.map((p) => (
                      <td key={p.id} className="p-3.5 tabular-nums-strict">
                        {formatInr(p.pricePerSqftInr)}/sq ft
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 text-text-secondary">Area &amp; Basis</td>
                    {compared.map((p) => (
                      <td key={p.id} className="p-3.5">
                        {formatArea(p.areaValue, p.areaUnit)} • {formatAreaBasis(p.areaBasis)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 text-text-secondary">Indicative Gross Yield</td>
                    {compared.map((p) => {
                      const grossYield =
                        p.monthlyRentAskingInr && p.askingPriceInr > 0
                          ? ((p.monthlyRentAskingInr * 12) / p.askingPriceInr) * 100
                          : null;
                      return (
                        <td key={p.id} className="p-3.5 tabular-nums-strict">
                          {grossYield !== null ? (
                            `${grossYield.toFixed(2)}%`
                          ) : (
                            <Badge variant="insufficient">Insufficient Data</Badge>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="p-3.5 text-text-secondary">Verification / Data Tag</td>
                    {compared.map((p) => (
                      <td key={p.id} className="p-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={p.verificationStatus === 'verified' ? 'positive' : 'warning'}>
                            {p.verificationStatus}
                          </Badge>
                          <Badge variant="info">LIVE DB</Badge>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Save Comparison to Investor Workspace</CardTitle>
              <BookmarkCheck className="h-4 w-4 text-positive" aria-hidden="true" />
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <Input
                  label="Comparison Label"
                  placeholder="e.g., Kurla East vs Kurla West 2 BHK Shortlist"
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                />
              </div>
              <Button variant="primary" size="md" loading={saving} onClick={handleSaveComparison}>
                Save Comparison
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {savedComparisons.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Saved Comparisons ({savedComparisons.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {savedComparisons.map((sc) => (
              <div key={sc.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                <span className="font-medium text-text-primary">{sc.title}</span>
                <span className="text-text-muted">{sc.propertyIds.length} properties • {sc.createdAt.slice(0, 10)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
