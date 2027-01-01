import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { fetchPublishedPropertiesFromDb } from '@/services/marketplaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyFilterState, type PropertyListing } from '@/types/property';
import { Badge, Button, EmptyState, ErrorState, SectionHeader, SkeletonCard } from '@/components/common';
import { MarketplaceFilters } from '@/components/marketplace/MarketplaceFilters';
import { PropertyCard } from '@/components/marketplace/PropertyCard';

export function PropertyMarketplacePage() {
  const { isConfigured } = useAuth();
  const { comparePropertyIds } = useWorkspaceSession();
  const [filters, setFilters] = useState<PropertyFilterState>(DEFAULT_PROPERTY_FILTERS);
  const [dbListings, setDbListings] = useState<PropertyListing[]>([]);
  const [loadingDb, setLoadingDb] = useState(isConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isConfigured) {
      setLoadingDb(false);
      setDbListings([]);
      setLoadError(null);
      return;
    }
    let mounted = true;
    setLoadingDb(true);
    setLoadError(null);
    setDbListings([]);
    void fetchPublishedPropertiesFromDb(filters)
      .then((res) => {
        if (!mounted) return;
        if (res.ok) {
          setDbListings(res.listings);
          setLoadError(null);
        } else {
          setLoadError(res.error ?? 'The published listings query failed.');
        }
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setLoadError(error instanceof Error ? error.message : 'The published listings query failed.');
      })
      .finally(() => {
        if (mounted) setLoadingDb(false);
      });
    return () => {
      mounted = false;
    };
  }, [filters, isConfigured, reloadKey]);

  const activeListings = dbListings;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Property Marketplace"
        subtitle="Search published homes, commercial space, and land across Mumbai, Navi Mumbai, Thane, and the wider MMR."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/compare">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Compare ({comparePropertyIds.length}/3)
              </Button>
            </Link>
          </div>
        }
      />

      {isConfigured ? (
        <div className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs ${loadError ? 'border-negative/35 bg-negative/10' : 'border-positive/35 bg-positive/10'}`}>
          <span className="text-text-primary font-medium">
            Live Supabase Query: showing only Admin-approved <code>listing_status = published</code> listings.
          </span>
          <Badge variant={loadError ? 'negative' : 'positive'}>
            {loadingDb ? 'LOADING' : loadError ? 'QUERY ERROR' : 'LIVE DB'}
          </Badge>
        </div>
      ) : (
        <div role="status" className="rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-xs text-text-secondary">
          Connect Supabase to load published listings. No property inventory is available in this session.
        </div>
      )}

      <MarketplaceFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_PROPERTY_FILTERS)}
      />

      <div className="flex items-center justify-between text-xs text-text-secondary">
        <span>
          Showing <strong className="text-text-primary">{loadingDb || loadError || !isConfigured ? '—' : activeListings.length}</strong>{' '}
          published database listing(s)
        </span>
        <span>Exact owner street addresses remain isolated in property_private_details</span>
      </div>

      {loadingDb ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : !isConfigured ? (
        <ErrorState
          title="Supabase connection required"
          message="Configure the live Supabase project to load Admin-approved published properties."
        />
      ) : loadError ? (
        <ErrorState
          title="Could not load published properties"
          message={loadError}
          onRetry={() => setReloadKey((value) => value + 1)}
        />
      ) : activeListings.length === 0 ? (
        <EmptyState
          title="No published listings match the current filters"
          description={
            'No Admin-approved database listings matched. Submit source-backed listings in the Owner/Builder Portal and approve them in Admin Dashboard.'
          }
          action={
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={() => setFilters(DEFAULT_PROPERTY_FILTERS)}>
                Reset filters
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeListings.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </div>
  );
}
