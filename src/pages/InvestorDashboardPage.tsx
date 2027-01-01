import { Link } from 'react-router-dom';
import { Bookmark, Calculator, GitCompareArrows, MessageSquareText, Sparkles } from 'lucide-react';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
  StatTile,
} from '@/components/common';

export function InvestorDashboardPage() {
  const { watchlistPropertyIds, watchlistLocalitySlugs, comparePropertyIds } = useWorkspaceSession();

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Investor Dashboard"
        subtitle="Central desk for saved properties, Kurla & MMR locality watchlists, comparisons, and scenarios."
        actions={<Badge variant="info">Default Role: buyer_investor</Badge>}
      />

      <Card className="border-warning/35 bg-warning/10">
        <CardContent className="flex items-start gap-3">
          <Sparkles className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text-primary">Simulated Portfolio Boundary:</strong> Any virtual portfolio items tracked in LANDX represent analytical simulations only — never actual legal ownership, fractional shares, wallets, or regulated securities.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile
          label="Watched Localities"
          value={String(watchlistLocalitySlugs.length)}
          badgeText="SESSION"
          badgeVariant="info"
          meta="Includes Kurla East & Kurla West"
          icon={<Bookmark className="h-3.5 w-3.5 text-positive" aria-hidden="true" />}
        />
        <StatTile
          label="Saved Properties"
          value={String(watchlistPropertyIds.length)}
          badgeText="SESSION"
          badgeVariant="info"
          meta="Saved published database listings"
        />
        <StatTile
          label="Comparison Tray"
          value={`${comparePropertyIds.length} / 3`}
          badgeText="ACTIVE"
          badgeVariant="neutral"
          meta="Side-by-side matrix ready"
          icon={<GitCompareArrows className="h-3.5 w-3.5 text-info" aria-hidden="true" />}
        />
        <StatTile
          label="Saved Scenarios & Enquiries"
          value="0 Live"
          badgeText="AUTH GATE"
          badgeVariant="neutral"
          meta="Requires authenticated Supabase tables"
          icon={<Calculator className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Watchlist Management</CardTitle>
            <CardDescription>Review tracked Kurla &amp; MMR localities and properties.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/watchlist">
              <Button variant="secondary" size="sm">Open Watchlist</Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Financial Modeling</CardTitle>
            <CardDescription>Model acquisition cost, rent yield, and expenses.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/calculator">
              <Button variant="secondary" size="sm">Open Calculator</Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Enquiry &amp; Visit History</CardTitle>
            <CardDescription>Track submitted seller enquiries and site visits.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/enquiries">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Open Enquiries
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
