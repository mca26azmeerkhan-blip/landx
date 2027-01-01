import { createContext, useContext } from 'react';
import type { UserRoleContext } from '@/types/auth';
import type { NotificationItem } from '@/types/ui';

export interface WorkspaceSessionContextValue {
  user: UserRoleContext;
  watchlistPropertyIds: string[];
  watchlistLocalitySlugs: string[];
  comparePropertyIds: string[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  toggleWatchProperty: (propertyId: string) => boolean;
  toggleWatchLocality: (slug: string) => boolean;
  toggleCompareProperty: (propertyId: string) => { added: boolean; limitReached: boolean };
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

export const WorkspaceSessionContext = createContext<WorkspaceSessionContextValue | null>(null);

export function useWorkspaceSession(): WorkspaceSessionContextValue {
  const ctx = useContext(WorkspaceSessionContext);
  if (!ctx) {
    throw new Error('useWorkspaceSession must be used within a WorkspaceSessionProvider.');
  }
  return ctx;
}

