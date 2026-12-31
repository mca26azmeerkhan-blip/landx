import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { RoleApprovalStatus, UserRole } from '@/types/auth';

export interface UserProfileRecord {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  preferredAreaUnit: 'sqft' | 'sqm' | 'acre';
}

export interface SellerRoleRequestRecord {
  id: string;
  userId: string;
  requestedRole: 'owner' | 'builder';
  organizationName: string;
  reraRegistrationNo: string | null;
  evidenceNotes: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewerNotes: string | null;
  createdAt: string;
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
  requiresEmailVerification?: boolean;
  code?: string;
}

export interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  authUser: User | null;
  profile: UserProfileRecord | null;
  roles: UserRole[];
  primaryRole: UserRole;
  ownerRequestStatus: RoleApprovalStatus;
  builderRequestStatus: RoleApprovalStatus;
  myRoleRequests: SellerRoleRequestRecord[];
  hasRole: (role: UserRole) => boolean;
  signUp: (input: { email: string; password: string; fullName: string }) => Promise<AuthActionResult>;
  signIn: (input: { email: string; password: string }) => Promise<AuthActionResult>;
  resendSignupConfirmation: (email: string) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  updateProfile: (input: {
    fullName: string;
    phone?: string;
    preferredAreaUnit: 'sqft' | 'sqm' | 'acre';
  }) => Promise<AuthActionResult>;
  requestSellerRole: (input: {
    requestedRole: 'owner' | 'builder';
    organizationName: string;
    reraRegistrationNo?: string;
    evidenceNotes: string;
  }) => Promise<AuthActionResult>;
  refreshAuthData: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return ctx;
}
