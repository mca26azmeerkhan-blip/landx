import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { useAuth } from '@/hooks/useAuth';
import { getLocalityProfiles } from '@/services/marketService';
import { fetchPublishedPropertiesFromDb } from '@/services/marketplaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyListing } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  SectionHeader,
} from '@/components/common';

export function WatchlistPage() {
  const {
    watchlistLocalitySlugs,
    watchlistPropertyIds,
    toggleWatchLocality,
    toggleWatchProperty,
  } = useWorkspaceSession();
  const { isConfigured } = useAuth();
  const [publishedListings, setPublishedListings] = useState<PropertyListing[]>([]);

  useEffect(() => {
    if (!isConfigured) {
      setPublishedListings([]);
      return;
    }
    let active = true;
    void fetchPublishedPropertiesFromDb(DEFAULT_PROPERTY_FILTERS).then((result) => {
      if (active) setPublishedListings(result.ok ? result.listings : []);
    });
    return () => { active = false; };
  }, [isConfigured]);

  const watchedLocalities = getLocalityProfiles().data.filter((loc) =>
    watchlistLocalitySlugs.includes(loc.slug)
  );
  const watchedProperties = publishedListings.filter((prop) =>
    watchlistPropertyIds.includes(prop.id)
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Watchlist"
        subtitle="Track supported localities and save published database listings for later review."
        actions={<Badge variant={isConfigured ? 'info' : 'warning'}>{isConfigured ? 'Account Workspace' : 'Supabase Not Configured'}</Badge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tracked Localities ({watchedLocalities.length})</CardTitle>
              <CardDescription>Click any locality to open its segment profile.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {watchedLocalities.length === 0 ? (
              <EmptyState
                compact
                title="No localities watched"
                description="Use the Watch button on any Locality Intelligence page."
                action={
                  <Link to="/localities/kurla-east">
                    <Button size="sm" variant="primary">Open Kurla East</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {watchedLocalities.map((loc) => (
                  <li
                    key={loc.slug}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5"
                  >
                    <Link to={`/localities/${loc.slug}`} className="min-w-0 hover:text-positive">
                      <p className="text-xs font-semibold text-text-primary">{loc.name}</p>
                      <p className="text-[11px] text-text-muted">{loc.region}</p>
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleWatchLocality(loc.slug)}
                      aria-label={`Remove ${loc.name}`}
                      leftIcon={<Trash2 className="h-3.5 w-3.5 text-negative" aria-hidden="true" />}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Saved Properties ({watchedProperties.length})</CardTitle>
              <CardDescription>Published listings saved to your workspace.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {watchedProperties.length === 0 ? (
              <EmptyState
                compact
                title="No saved properties"
                description="Save properties from the Marketplace to review them here."
                action={
                  <Link to="/marketplace">
                    <Button size="sm" variant="primary">Browse Marketplace</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {watchedProperties.map((prop) => (
                  <li
                    key={prop.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5"
                  >
                    <Link to={`/properties/${prop.id}`} className="min-w-0 hover:text-positive">
                      <p className="text-xs font-semibold text-text-primary truncate">{prop.title}</p>
                      <p className="text-[11px] text-text-muted">
                        {prop.localityName} • {formatInr(prop.askingPriceInr, true)}
                      </p>
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleWatchProperty(prop.id)}
                      aria-label={`Remove ${prop.title}`}
                      leftIcon={<Trash2 className="h-3.5 w-3.5 text-negative" aria-hidden="true" />}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
