import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useDemoSession } from '@/hooks/useDemoSession';
import { searchDemoProperties } from '@/services/listingService';
import { fetchPublishedPropertiesFromDb } from '@/services/marketplaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyFilterState, type PropertyListing } from '@/types/property';
import { Badge, Button, EmptyState, SectionHeader, SkeletonCard } from '@/components/common';
import { DemoNoticeBanner } from '@/components/investment/DemoNoticeBanner';
import { MarketplaceFilters } from '@/components/marketplace/MarketplaceFilters';
import { PropertyCard } from '@/components/marketplace/PropertyCard';

export function PropertyMarketplacePage() {
  const { isConfigured } = useAuth();
  const { comparePropertyIds } = useDemoSession();
  const [filters, setFilters] = useState<PropertyFilterState>(DEFAULT_PROPERTY_FILTERS);
  const [dbListings, setDbListings] = useState<PropertyListing[]>([]);
  const [loadingDb, setLoadingDb] = useState(false);
  const [showDemoFallback, setShowDemoFallback] = useState(!isConfigured);

  useEffect(() => {
    if (!isConfigured) {
      setShowDemoFallback(true);
      return;
    }
    let mounted = true;
    setLoadingDb(true);
    void fetchPublishedPropertiesFromDb(filters).then((res) => {
      if (!mounted) return;
      setLoadingDb(false);
      if (res.ok) {
        setDbListings(res.listings);
      }
    });
    return () => {
      mounted = false;
    };
  }, [filters, isConfigured]);

  const demoResults = searchDemoProperties(filters).data;
  const activeListings = isConfigured && !showDemoFallback ? dbListings : demoResults;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Property Marketplace"
        subtitle="Search published homes, commercial space, and land across Mumbai, Navi Mumbai, Thane, and the wider MMR."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isConfigured ? (
              <Button
                size="sm"
                variant={showDemoFallback ? 'primary' : 'outline'}
                onClick={() => setShowDemoFallback((v) => !v)}
              >
                {showDemoFallback ? 'Showing DEMO Listings' : 'Live DB Listings'}
              </Button>
            ) : null}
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

      {!isConfigured || showDemoFallback ? (
        <DemoNoticeBanner
          title="Showcase Marketplace — Demo Listings Only"
          message={
            isConfigured
              ? 'Demo showcase toggle active. Toggle back to Live DB Listings to view approved published database listings.'
              : 'Configure Supabase in .env.local and run migrations 0001–0009 to query live published database listings.'
          }
        />
      ) : (
        <div className="flex items-center justify-between rounded-lg border border-positive/35 bg-positive/10 px-4 py-2.5 text-xs">
          <span className="text-text-primary font-medium">
            Live Supabase Query: showing only Admin-approved <code>listing_status = published</code> listings.
          </span>
          <Badge variant="positive">LIVE DB</Badge>
        </div>
      )}

      <MarketplaceFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_PROPERTY_FILTERS)}
      />

      <div className="flex items-center justify-between text-xs text-text-secondary">
        <span>
          Showing <strong className="text-text-primary">{activeListings.length}</strong>{' '}
          {isConfigured && !showDemoFallback ? 'published database listing(s)' : 'showcase listing(s)'}
        </span>
        <span>Exact owner street addresses remain isolated in property_private_details</span>
      </div>

      {loadingDb ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : activeListings.length === 0 ? (
        <EmptyState
          title="No listings match the current filters"
          description={
            isConfigured && !showDemoFallback
              ? 'No published database listings matched. Submit listings in Owner/Builder Portal and approve via Admin Dashboard.'
              : 'Try clearing your search query or disabling the verified-only filter.'
          }
          action={
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={() => setFilters(DEFAULT_PROPERTY_FILTERS)}>
                Reset filters
              </Button>
              {isConfigured && !showDemoFallback ? (
                <Button variant="outline" size="sm" onClick={() => setShowDemoFallback(true)}>
                  Preview DEMO Listings
                </Button>
              ) : null}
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
