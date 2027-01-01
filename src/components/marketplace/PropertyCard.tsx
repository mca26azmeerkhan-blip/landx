import { Link } from 'react-router-dom';
import { Bookmark, GitCompareArrows, MapPin, ShieldCheck } from 'lucide-react';
import { formatArea, formatInr } from '@/lib/formatters';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { useToast } from '@/hooks/useToast';
import type { PropertyListing } from '@/types/property';
import { Badge, Button, Card } from '@/components/common';

export function PropertyCard({ property }: { property: PropertyListing }) {
  const {
    watchlistPropertyIds,
    comparePropertyIds,
    toggleWatchProperty,
    toggleCompareProperty,
  } = useWorkspaceSession();
  const { pushToast } = useToast();

  const isSaved = watchlistPropertyIds.includes(property.id);
  const isCompared = comparePropertyIds.includes(property.id);

  const handleSave = () => {
    const added = toggleWatchProperty(property.id);
    pushToast({
      title: added ? 'Added to session watchlist' : 'Removed from watchlist',
      description: 'Session watchlist state only until Supabase Auth persistence is active.',
      variant: 'info',
    });
  };

  const handleCompare = () => {
    const res = toggleCompareProperty(property.id);
    if (res.limitReached) {
      pushToast({
        title: 'Comparison limit reached (max 3)',
        description: 'Remove one property on the Comparison page before adding another.',
        variant: 'warning',
      });
      return;
    }
    pushToast({
      title: res.added ? 'Added to comparison tray' : 'Removed from comparison',
      variant: 'info',
    });
  };

  return (
    <Card className="flex flex-col justify-between gap-4 hover:border-border-strong transition-colors">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={property.intent === 'buy' ? 'info' : 'neutral'}>
              {property.intent === 'buy' ? 'For Sale' : 'For Rent'}
            </Badge>
            <Badge variant="neutral">{property.category}</Badge>
            {property.isSyntheticDemo ? <Badge variant="demo">DEMO DATA</Badge> : null}
          </div>

          <Badge
            variant={
              property.verificationStatus === 'verified'
                ? 'positive'
                : property.verificationStatus === 'pending'
                  ? 'warning'
                  : 'neutral'
            }
            icon={<ShieldCheck className="h-3 w-3" aria-hidden="true" />}
          >
            {property.verificationStatus}
          </Badge>
        </div>

        <div>
          <Link
            to={`/properties/${property.id}`}
            className="text-sm font-semibold text-text-primary hover:text-positive transition-colors line-clamp-2"
          >
            {property.title}
          </Link>
          <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
            <MapPin className="h-3.5 w-3.5 text-text-muted shrink-0" aria-hidden="true" />
            <span>
              {property.approxLocationLabel} • {property.region}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas/70 p-2.5">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-text-muted">
              {property.intent === 'rent' ? 'Asking Monthly Rent' : 'Asking Price'}
            </p>
            <p className="mt-0.5 text-base font-semibold text-text-primary tabular-nums-strict">
              {property.intent === 'rent' && property.monthlyRentAskingInr
                ? `${formatInr(property.monthlyRentAskingInr)} / mo`
                : formatInr(property.askingPriceInr, true)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-text-muted">Normalized Rate</p>
            <p className="mt-0.5 text-sm font-medium text-text-primary tabular-nums-strict">
              {formatInr(property.pricePerSqftInr)}/sq ft
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
          <span>{formatArea(property.areaValue, property.areaUnit, property.areaBasis)}</span>
          <span className="capitalize">{property.sellerType} listing</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={isSaved ? 'primary' : 'outline'}
            onClick={handleSave}
            leftIcon={<Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {isSaved ? 'Saved' : 'Save'}
          </Button>
          <Button
            size="sm"
            variant={isCompared ? 'secondary' : 'outline'}
            onClick={handleCompare}
            leftIcon={<GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {isCompared ? 'Comparing' : 'Compare'}
          </Button>
        </div>

        <Link
          to={`/properties/${property.id}`}
          className="text-xs font-medium text-info hover:underline"
        >
          View dossier →
        </Link>
      </div>
    </Card>
  );
}
