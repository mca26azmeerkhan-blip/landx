import { createContext, useContext } from 'react';
import type { CsvImportSummary, MarketObservationRecord } from '@/types/kurla';

export interface ImportJobSummary {
  id: string;
  fileName: string;
  totalRows: number;
  acceptedCount: number;
  rejectedCount: number;
  duplicateCount: number;
  importedAt: string;
}

export interface MarketObservationsContextValue {
  verifiedObservations: MarketObservationRecord[];
  pendingObservations: MarketObservationRecord[];
  demoObservations: MarketObservationRecord[];
  importJobs: ImportJobSummary[];
  loadingObservations: boolean;
  persistenceMode: 'supabase' | 'local-session';
  showDemoShowcase: boolean;
  setShowDemoShowcase: (value: boolean) => void;
  importCsvObservations: (csvText: string, fileName: string) => Promise<CsvImportSummary>;
  submitManualObservation: (
    obs: Omit<MarketObservationRecord, 'id' | 'collectionDate' | 'verificationStatus' | 'isSyntheticDemo'>
  ) => Promise<{ ok: boolean; message: string }>;
  approveObservation: (id: string) => Promise<{ ok: boolean; message?: string }>;
  rejectObservation: (id: string) => Promise<{ ok: boolean; message?: string }>;
  reloadObservations: () => Promise<void>;
}

export const MarketObservationsContext = createContext<MarketObservationsContextValue | null>(null);

export function useMarketObservations(): MarketObservationsContextValue {
  const ctx = useContext(MarketObservationsContext);
  if (!ctx) {
    throw new Error('useMarketObservations must be used within AppProviders.');
  }
  return ctx;
}
