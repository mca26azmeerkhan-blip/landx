import { useState } from 'react';
import { KurlaMapExplorer } from '@/components/maps/KurlaMapExplorer';
import { SectionHeader } from '@/components/common';

export function MapExplorerPage() {
  const [selectedDivision, setSelectedDivision] = useState<
    'mmr' | 'all' | 'kurla-east' | 'kurla-west'
  >('mmr');

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Map Explorer — Mumbai Metropolitan Region"
        subtitle="Find projects and published properties across Mumbai, Navi Mumbai, Thane, and the wider MMR. Search by locality, project, or PIN code."
      />

      <div role="note" className="rounded-lg border border-border bg-panel px-3 py-2 text-xs text-text-secondary">
        Map layers show public geography references, admin-approved project records, and published listings when available. Exact property addresses stay private.
      </div>

      <KurlaMapExplorer
        selectedDivision={selectedDivision}
        onSelectDivision={setSelectedDivision}
      />
    </div>
  );
}
