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
        subtitle="Explore approximate public town-centre references across MMR and detailed public places in the Kurla pilot."
      />

      {showDemoShowcase ? (
        <DemoNoticeBanner
          title="Synthetic demo listings are visible"
          message="Demo pins are illustrative and are excluded from live market observations and calculations. Turn off Show demo listings to hide them."
        />
      ) : (
        <div role="note" className="rounded-lg border border-border bg-panel px-3 py-2 text-xs text-text-secondary">
          Showing public geographic references only. No property prices or synthetic listing pins are included in this map view.
        </div>
      )}

      <KurlaMapExplorer
        selectedDivision={selectedDivision}
        onSelectDivision={setSelectedDivision}
      />
    </div>
  );
}
