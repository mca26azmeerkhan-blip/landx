import { useState } from 'react';
import { KurlaMapExplorer } from '@/components/maps/KurlaMapExplorer';
import { SectionHeader } from '@/components/common';
import { DemoNoticeBanner } from '@/components/investment/DemoNoticeBanner';
import { useMarketObservations } from '@/hooks/useMarketObservations';

export function MapExplorerPage() {
  const { showDemoShowcase } = useMarketObservations();
  const [selectedDivision, setSelectedDivision] = useState<
    'mmr' | 'all' | 'kurla-east' | 'kurla-west'
  >('mmr');

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Map Explorer — Mumbai Metropolitan Region"
        subtitle="Find projects and published properties across Mumbai, Navi Mumbai, Thane, and the wider MMR. Search by locality, project, or PIN code."
      />

      {showDemoShowcase ? (
        <DemoNoticeBanner
          title="Synthetic demo pins are visible"
          message="Demo pins are illustrative and stay separate from published listings and approved market observations. Turn off Show demo listings to hide them."
        />
      ) : (
        <div role="note" className="rounded-lg border border-border bg-panel px-3 py-2 text-xs text-text-secondary">
          Live layers show public project references, Admin-approved published listing locations, and locality observations when available. Exact property addresses stay private.
        </div>
      )}

      <KurlaMapExplorer
        selectedDivision={selectedDivision}
        onSelectDivision={setSelectedDivision}
      />
    </div>
  );
}
