import { createContext, useContext } from 'react';
import type { CsvImportSummary, MarketObservationRecord, ObservationGeoOption } from '@/types/kurla';

export interface ImportJobSummary {
  id: string;
  fileName: string;
  totalRows: number;
  acceptedCount: number;
  rejectedCount: number;
  duplicateCount: number;
  importedAt: string;
  persistenceStatus: 'supabase';
}

export interface MarketObservationsContextValue {
  verifiedObservations: MarketObservationRecord[];
  pendingObservations: MarketObservationRecord[];
  importJobs: ImportJobSummary[];
  observationGeoNodes: ObservationGeoOption[];
  loadingObservations: boolean;
  persistenceMode: 'supabase' | 'local-session' | 'unavailable';
  observationLoadError: string | null;
  adminQueueLoadError: string | null;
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
