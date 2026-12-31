import { RotateCcw } from 'lucide-react';
import type { PropertyFilterState } from '@/types/property';
import { Button, Card, Input, Select } from '@/components/common';

export function MarketplaceFilters({
  filters,
  onChange,
  onReset,
}: {
  filters: PropertyFilterState;
  onChange: (next: PropertyFilterState) => void;
  onReset: () => void;
}) {
  return (
    <Card padding="md">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <Input
          label="Search listings"
          placeholder="Mumbai, Navi Mumbai, area, project, PIN…"
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
        />

        <Select
          label="Intent"
          value={filters.intent}
          onChange={(e) =>
            onChange({ ...filters, intent: e.target.value as PropertyFilterState['intent'] })
          }
          options={[
            { value: 'all', label: 'Buy & Rent' },
            { value: 'buy', label: 'Buy' },
            { value: 'rent', label: 'Rent' },
          ]}
        />

        <Select
          label="Category"
          value={filters.category}
          onChange={(e) =>
            onChange({ ...filters, category: e.target.value as PropertyFilterState['category'] })
          }
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'Residential', label: 'Residential' },
            { value: 'Commercial', label: 'Commercial' },
            { value: 'Land', label: 'Land' },
          ]}
        />

        <Select
          label="MMR Region"
          value={filters.region}
          onChange={(e) =>
            onChange({ ...filters, region: e.target.value as PropertyFilterState['region'] })
          }
          options={[
            { value: 'all', label: 'All MMR Regions' },
            { value: 'Mumbai', label: 'Mumbai (incl. Kurla)' },
            { value: 'Navi Mumbai', label: 'Navi Mumbai' },
            { value: 'Thane', label: 'Thane' },
            { value: 'Other MMR', label: 'Other MMR' },
          ]}
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-text-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.verificationOnly}
              onChange={(e) => onChange({ ...filters, verificationOnly: e.target.checked })}
              className="h-4 w-4 rounded border-border-strong bg-canvas accent-positive"
            />
            <span>Verified only</span>
          </label>

          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Reset
          </Button>
        </div>
      </div>
    </Card>
  );
}
