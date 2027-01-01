import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { RoleApprovalStatus, UserRole, UserRoleContext } from '@/types/auth';
import type { MarketObservationRecord, ObservationGeoOption } from '@/types/kurla';
import type { NotificationItem, ToastMessage } from '@/types/ui';
import {
  getLocalIsoDate,
  getMarketObservationSourceError,
  parseMarketObservationCsv,
} from '@/lib/csvImporter';
import { getSupabaseClient } from '@/lib/supabase';
import { getAuthRedirectUrl } from '@/lib/authRedirect';
import { fetchUserProfileAndRoles } from '@/services/authService';
import { DATA_SOURCES_CATALOG } from '@/services/dataSourcesCatalog';
import { INITIAL_VERIFIED_OBSERVATIONS } from '@/services/kurlaData';
import {
  loadObservationsFromSupabase,
  persistCsvBatchToSupabase,
  reviewObservationInSupabase,
} from '@/services/observationsService';
import {
  fetchUserWatchlist,
  toggleWatchLocalityInDb,
  toggleWatchPropertyInDb,
} from '@/services/workspaceDbService';
import {
  AuthContext,
  useAuth,
  type AuthActionResult,
  type AuthContextValue,
  type SellerRoleRequestRecord,
  type UserProfileRecord,
} from '@/hooks/useAuth';
import { WorkspaceSessionContext, type WorkspaceSessionContextValue } from '@/hooks/useWorkspaceSession';
import {
  MarketObservationsContext,
  type ImportJobSummary,
  type MarketObservationsContextValue,
} from '@/hooks/useMarketObservations';
import { ToastContext, type ToastInput } from '@/hooks/useToast';

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, variant = 'info' }: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const value = useMemo(
    () => ({ toasts, pushToast, dismissToast }),
    [toasts, pushToast, dismissToast]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

function deriveRoleApproval(
  roles: UserRole[],
  requests: SellerRoleRequestRecord[],
  target: 'owner' | 'builder'
): RoleApprovalStatus {
  if (roles.includes(target)) return 'approved';
  const latest = requests.find((r) => r.requestedRole === target);
  if (!latest) return 'none';
  return latest.status;
}

function AuthProvider({ children }: { children: ReactNode }) {
  const client = getSupabaseClient();
  const isConfigured = Boolean(client);

  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [roles, setRoles] = useState<UserRole[]>(['buyer_investor']);
  const [myRoleRequests, setMyRoleRequests] = useState<SellerRoleRequestRecord[]>([]);

  const loadAccountData = useCallback(async (uid: string) => {
    const res = await fetchUserProfileAndRoles(uid);
    setProfile(res.profile);
    setRoles(res.roles);
    setMyRoleRequests(res.requests);
  }, []);

  const refreshAuthData = useCallback(async () => {
    if (!authUser) return;
    await loadAccountData(authUser.id);
  }, [authUser, loadAccountData]);

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;

    void client.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      setAuthUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        await loadAccountData(currentSession.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: subscription } = client.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setAuthUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          await loadAccountData(nextSession.user.id);
        } else {
          setProfile(null);
          setRoles(['buyer_investor']);
          setMyRoleRequests([]);
        }
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [client, loadAccountData]);

  const signUp: AuthContextValue['signUp'] = useCallback(
    async ({ email, password, fullName }) => {
      if (!client) {
        return { ok: false, message: 'Supabase credentials are not configured.' };
      }
      const { data, error } = await client.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: getAuthRedirectUrl('/login?confirmed=1'),
        },
      });
      if (error) {
        if (error.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(error.message)) {
          return {
            ok: false,
            code: error.code,
            message: 'Supabase has temporarily rate-limited confirmation emails. Stop retrying and wait about an hour, or configure custom SMTP. Check Authentication → Users before registering again; the account may already exist.',
          };
        }
        if (error.code === 'user_already_exists') {
          return {
            ok: false,
            code: error.code,
            message: 'An account already exists for this email. Sign in or resend its confirmation email.',
          };
        }
        return { ok: false, code: error.code, message: error.message };
      }

      const needsConfirmation = Boolean(data.user && !data.session);
      return {
        ok: true,
        requiresEmailVerification: needsConfirmation,
        message: needsConfirmation
          ? 'Account created! Check your email to confirm your address before signing in.'
          : 'Account created and signed in with default buyer_investor role.',
      };
    },
    [client]
  );

  const signIn: AuthContextValue['signIn'] = useCallback(
    async ({ email, password }) => {
      if (!client) {
        return { ok: false, message: 'Supabase credentials are not configured.' };
      }
      const { error } = await client.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error?.code === 'email_not_confirmed') {
        return {
          ok: false,
          code: error?.code,
          message: 'This account email is not confirmed. Open the confirmation link from Supabase Auth, or resend it below. Use the exact email entered during registration.',
        };
      }
      if (error?.code === 'invalid_credentials') {
        return {
          ok: false,
          code: error.code,
          message: 'Email or password did not match. If this account is confirmed, use “Forgot password?” below to set a new password for this exact email, then sign in again. Admin access is separate from your password.',
        };
      }
      if (error) return { ok: false, code: error.code, message: error.message };
      return { ok: true, message: 'Signed in successfully.' };
    },
    [client]
  );

  const resendSignupConfirmation: AuthContextValue['resendSignupConfirmation'] = useCallback(
    async (email) => {
      if (!client) {
        return { ok: false, message: 'Supabase credentials are not configured.' };
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) {
        return { ok: false, message: 'Enter the exact email address used during registration.' };
      }
      const { error } = await client.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: { emailRedirectTo: getAuthRedirectUrl('/login?confirmed=1') },
      });
      if (error?.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(error?.message ?? '')) {
        return {
          ok: false,
          code: error?.code,
          message: 'Supabase has temporarily rate-limited confirmation emails. Wait about an hour before retrying, or configure custom SMTP. Check Authentication → Users to see whether the account already exists.',
        };
      }
      if (error?.code === 'email_not_confirmed') {
        return { ok: false, code: error.code, message: error.message };
      }
      if (error) return { ok: false, code: error.code, message: error.message };
      return {
        ok: true,
        message: `Confirmation email requested for ${normalizedEmail}. Check Inbox and Spam, then use the link before signing in.`,
      };
    },
    [client]
  );

  const signOut: AuthContextValue['signOut'] = useCallback(async () => {
    if (!client) {
      return { ok: false, message: 'Supabase credentials are not configured.' };
    }
    const { error } = await client.auth.signOut();
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: 'Signed out.' };
  }, [client]);

  const sendPasswordReset: AuthContextValue['sendPasswordReset'] = useCallback(
    async (email) => {
      if (!client) {
        return { ok: false, message: 'Supabase credentials are not configured.' };
      }
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: getAuthRedirectUrl('/reset-password'),
      });
      if (
        error?.code === 'over_email_send_rate_limit' ||
        /email rate limit exceeded/i.test(error?.message ?? '')
      ) {
        return {
          ok: false,
          code: error?.code,
          message:
            'Supabase has temporarily limited recovery emails. Stop retrying and wait up to an hour, or configure custom SMTP in Supabase Auth settings. Then request one new reset email from the live LANDX site.',
        };
      }
      if (error) return { ok: false, message: error.message };
      return {
        ok: true,
        message: 'If an account matches that email, a password reset link has been sent.',
      };
    },
    [client]
  );

  const updatePassword: AuthContextValue['updatePassword'] = useCallback(
    async (newPassword) => {
      if (!client) {
        return { ok: false, message: 'Supabase credentials are not configured.' };
      }
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: 'Password updated successfully.' };
    },
    [client]
  );

  const updateProfile: AuthContextValue['updateProfile'] = useCallback(
    async ({ fullName, phone, preferredAreaUnit }): Promise<AuthActionResult> => {
      if (!client || !authUser) {
        return { ok: false, message: 'Sign in with a live Supabase account to update profile.' };
      }
      const { error } = await client
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone?.trim() || null,
          preferred_area_unit: preferredAreaUnit,
          updated_at: new Date().toISOString(),
        })
        .eq('id', authUser.id);

      if (error) return { ok: false, message: error.message };
      await loadAccountData(authUser.id);
      return { ok: true, message: 'Profile saved to Supabase.' };
    },
    [authUser, client, loadAccountData]
  );

  const requestSellerRole: AuthContextValue['requestSellerRole'] = useCallback(
    async ({ requestedRole, organizationName, reraRegistrationNo, evidenceNotes }) => {
      if (!client || !authUser) {
        return { ok: false, message: 'Sign in required before submitting a verification request.' };
      }
      const { error } = await client.rpc('fn_request_seller_role', {
        p_requested_role: requestedRole,
        p_organization_name: organizationName,
        p_rera_no: reraRegistrationNo || null,
        p_evidence_notes: evidenceNotes,
      });
      if (error) return { ok: false, message: error.message };
      await loadAccountData(authUser.id);
      return {
        ok: true,
        message: `Verification request for ${requestedRole} submitted for Admin review.`,
      };
    },
    [authUser, client, loadAccountData]
  );

  const hasRole = useCallback((role: UserRole) => roles.includes(role), [roles]);

  const primaryRole: UserRole = useMemo(() => {
    if (roles.includes('admin')) return 'admin';
    if (roles.includes('builder')) return 'builder';
    if (roles.includes('owner')) return 'owner';
    return 'buyer_investor';
  }, [roles]);

  const ownerRequestStatus = useMemo(
    () => deriveRoleApproval(roles, myRoleRequests, 'owner'),
    [myRoleRequests, roles]
  );
  const builderRequestStatus = useMemo(
    () => deriveRoleApproval(roles, myRoleRequests, 'builder'),
    [myRoleRequests, roles]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured,
      loading,
      session,
      authUser,
      profile,
      roles,
      primaryRole,
      ownerRequestStatus,
      builderRequestStatus,
      myRoleRequests,
      hasRole,
      signUp,
      signIn,
      resendSignupConfirmation,
      signOut,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      requestSellerRole,
      refreshAuthData,
    }),
    [
      isConfigured,
      loading,
      session,
      authUser,
      profile,
      roles,
      primaryRole,
      ownerRequestStatus,
      builderRequestStatus,
      myRoleRequests,
      hasRole,
      signUp,
      signIn,
      resendSignupConfirmation,
      signOut,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      requestSellerRole,
      refreshAuthData,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function WorkspaceSessionProvider({ children }: { children: ReactNode }) {
  const { isConfigured, authUser, profile, primaryRole, ownerRequestStatus, builderRequestStatus } =
    useAuth();

  const [watchlistPropertyIds, setWatchlistPropertyIds] = useState<string[]>([]);
  const [watchlistLocalitySlugs, setWatchlistLocalitySlugs] = useState<string[]>([]);
  const [comparePropertyIds, setComparePropertyIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isConfigured) return;
    if (!authUser) {
      setWatchlistPropertyIds([]);
      setWatchlistLocalitySlugs([]);
      return;
    }
    void fetchUserWatchlist(authUser.id).then((res) => {
      setWatchlistPropertyIds(res.propertyIds);
      setWatchlistLocalitySlugs(res.localitySlugs);
    });
  }, [authUser, isConfigured]);

  const userContext = useMemo<UserRoleContext>(
    () => ({
      id: authUser?.id ?? '',
      displayName: profile?.fullName || authUser?.email?.split('@')[0] || 'Guest Investor',
      email: authUser?.email ?? null,
      baseRole: 'buyer_investor',
      activeRole: primaryRole,
      ownerApproval: ownerRequestStatus,
      builderApproval: builderRequestStatus,
      isAuthenticated: Boolean(authUser),
    }),
    [
      authUser,
      builderRequestStatus,
      ownerRequestStatus,
      primaryRole,
      profile?.fullName,
    ]
  );

  const toggleWatchProperty = useCallback(
    (propertyId: string): boolean => {
      const currentlySaved = watchlistPropertyIds.includes(propertyId);
      setWatchlistPropertyIds((prev) =>
        currentlySaved ? prev.filter((id) => id !== propertyId) : [...prev, propertyId]
      );
      if (isConfigured && authUser) {
        void toggleWatchPropertyInDb(authUser.id, propertyId, currentlySaved);
      }
      return !currentlySaved;
    },
    [authUser, isConfigured, watchlistPropertyIds]
  );

  const toggleWatchLocality = useCallback(
    (slug: string): boolean => {
      const currentlySaved = watchlistLocalitySlugs.includes(slug);
      setWatchlistLocalitySlugs((prev) =>
        currentlySaved ? prev.filter((item) => item !== slug) : [...prev, slug]
      );
      if (isConfigured && authUser) {
        void toggleWatchLocalityInDb(authUser.id, slug, currentlySaved);
      }
      return !currentlySaved;
    },
    [authUser, isConfigured, watchlistLocalitySlugs]
  );

  const toggleCompareProperty = useCallback(
    (propertyId: string): { added: boolean; limitReached: boolean } => {
      if (comparePropertyIds.includes(propertyId)) {
        setComparePropertyIds((prev) => prev.filter((id) => id !== propertyId));
        return { added: false, limitReached: false };
      }
      if (comparePropertyIds.length >= 3) {
        return { added: false, limitReached: true };
      }
      setComparePropertyIds((prev) => [...prev, propertyId]);
      return { added: true, limitReached: false };
    },
    [comparePropertyIds]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const value = useMemo<WorkspaceSessionContextValue>(
    () => ({
      user: userContext,
      watchlistPropertyIds,
      watchlistLocalitySlugs,
      comparePropertyIds,
      notifications,
      unreadNotificationsCount,
      toggleWatchProperty,
      toggleWatchLocality,
      toggleCompareProperty,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      userContext,
      watchlistPropertyIds,
      watchlistLocalitySlugs,
      comparePropertyIds,
      notifications,
      unreadNotificationsCount,
      toggleWatchProperty,
      toggleWatchLocality,
      toggleCompareProperty,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return <WorkspaceSessionContext.Provider value={value}>{children}</WorkspaceSessionContext.Provider>;
}

function MarketObservationsProvider({ children }: { children: ReactNode }) {
  const { isConfigured, authUser, hasRole } = useAuth();
  const isAdmin = hasRole('admin');

  const [verifiedObservations, setVerifiedObservations] = useState<MarketObservationRecord[]>(
    INITIAL_VERIFIED_OBSERVATIONS
  );
  const [pendingObservations, setPendingObservations] = useState<MarketObservationRecord[]>([]);
  const [importJobs, setImportJobs] = useState<ImportJobSummary[]>([]);
  const [observationGeoNodes, setObservationGeoNodes] = useState<ObservationGeoOption[]>([]);
  const [loadingObservations, setLoadingObservations] = useState(false);
  const [persistenceMode, setPersistenceMode] = useState<
    'supabase' | 'local-session' | 'unavailable'
  >(
    'local-session'
  );
  const [observationLoadError, setObservationLoadError] = useState<string | null>(null);
  const [adminQueueLoadError, setAdminQueueLoadError] = useState<string | null>(null);

  const validGeoNodes = useMemo(
    () => new Map(observationGeoNodes.map((node) => [node.slug, { name: node.name, level: node.level }] as const)),
    [observationGeoNodes]
  );
  const validSources = useMemo(
    () => new Map(DATA_SOURCES_CATALOG.map((s) => [s.code, s.name])),
    []
  );

  const reloadObservations = useCallback(async () => {
    if (!isConfigured) {
      setPersistenceMode('local-session');
      setObservationLoadError(null);
      setAdminQueueLoadError(null);
      setVerifiedObservations([]);
      setPendingObservations([]);
      setImportJobs([]);
      setObservationGeoNodes([]);
      return;
    }
    setLoadingObservations(true);
    const res = await loadObservationsFromSupabase(isAdmin);
    setLoadingObservations(false);
    if (res.connected) {
      setPersistenceMode('supabase');
      setObservationLoadError(null);
      setVerifiedObservations(res.verified);
      setObservationGeoNodes(isAdmin ? res.geoNodes : []);
      setAdminQueueLoadError(res.adminQueueError);
      if (!res.adminQueueError) {
        setPendingObservations(res.pending);
        setImportJobs(res.importJobs);
      } else {
        setPendingObservations([]);
        setImportJobs([]);
      }
    } else {
      setPersistenceMode('unavailable');
      setObservationLoadError(res.error ?? 'Could not connect to Supabase market data.');
      setAdminQueueLoadError(null);
      setVerifiedObservations([]);
      setPendingObservations([]);
      setImportJobs([]);
      setObservationGeoNodes([]);
    }
  }, [isAdmin, isConfigured]);

  useEffect(() => {
    void reloadObservations();
  }, [reloadObservations]);

  const importCsvObservations: MarketObservationsContextValue['importCsvObservations'] =
    useCallback(
      async (csvText, fileName) => {
        const summary = parseMarketObservationCsv(csvText, {
          fileName,
          validGeoNodes,
          validSources,
          existingRecords: [...verifiedObservations, ...pendingObservations],
          allowSyntheticRows: false,
        });

        // A header-only template is a validation attempt, not an import job.
        if (summary.totalRows === 0) {
          return { ...summary, persistenceStatus: 'not-imported' };
        }

        if (
          !isConfigured || !authUser || !isAdmin || persistenceMode !== 'supabase' ||
          adminQueueLoadError || validGeoNodes.size === 0
        ) {
          return {
            ...summary,
            persistenceStatus: 'failed',
            persistenceError: adminQueueLoadError
              ? `Live admin data is unavailable: ${adminQueueLoadError}`
              : !isConfigured || !authUser || !isAdmin
                ? 'A live Supabase session with the server-verified admin role is required. Nothing was saved locally.'
                : validGeoNodes.size === 0
                  ? 'No live geography records are loaded. Nothing was saved.'
                  : 'Live Supabase is not ready. Nothing was saved locally.',
          };
        }

        if (summary.accepted.length === 0) {
          return {
            ...summary,
            persistenceStatus: 'failed',
            persistenceError: 'No valid rows were saved. Correct the row validation issues and try again.',
          };
        }

        const dbRes = await persistCsvBatchToSupabase({
          fileName,
          userId: authUser.id,
          totalRows: summary.totalRows,
          rejectedCount: summary.errors.length,
          validationErrors: summary.errors.map((e) => `Row ${e.rowNumber}: ${e.message}`),
          accepted: summary.accepted,
        });
        if (dbRes.ok) {
          await reloadObservations();
          return { ...summary, persistenceStatus: 'supabase' };
        }
        return {
          ...summary,
          persistenceStatus: 'failed',
          persistenceError: dbRes.error ?? 'Could not save the import to Supabase.',
        };
      },
      [
        authUser,
        adminQueueLoadError,
        isAdmin,
        isConfigured,
        persistenceMode,
        pendingObservations,
        reloadObservations,
        validGeoNodes,
        validSources,
        verifiedObservations,
      ]
    );

  const submitManualObservation: MarketObservationsContextValue['submitManualObservation'] =
    useCallback(
      async (obs) => {
        if (obs.priceType === 'synthetic_demo') {
          return {
            ok: false,
            message:
              'Synthetic observations are blocked from the live verification queue.',
          };
        }
        const hasValue =
          (obs.pricePerSqftInr !== null && obs.pricePerSqftInr > 0) ||
          (obs.monthlyRentPerSqftInr !== null && obs.monthlyRentPerSqftInr > 0);
        if (!hasValue) {
          return {
            ok: false,
            message: 'Provide a positive capital rate or monthly rent per sq ft.',
          };
        }

        const sourceError = getMarketObservationSourceError(obs.sourceCode, obs.priceType);
        if (sourceError) return { ok: false, message: sourceError };

        if (!obs.notes?.trim() || obs.notes.trim().length < 12) {
          return {
            ok: false,
            message: 'Add source evidence such as the source page, report/table, or deed reference.',
          };
        }

        if (obs.observationDate > getLocalIsoDate()) {
          return { ok: false, message: 'Observation date cannot be in the future.' };
        }

        const geography = validGeoNodes.get(obs.geoSlug);
        if (!geography || geography.level !== obs.locationLevel) {
          return { ok: false, message: 'Choose a geography from the live database hierarchy and match its location level.' };
        }

        if (!isConfigured || !authUser || !isAdmin || persistenceMode !== 'supabase' || adminQueueLoadError) {
          return {
            ok: false,
            message: adminQueueLoadError
              ? `Live admin data is unavailable: ${adminQueueLoadError}`
              : 'A live Supabase session with the server-verified admin role is required. Nothing was saved locally.',
          };
        }

        const record: MarketObservationRecord = {
          ...obs,
          id: `obs-manual-${Date.now()}`,
          collectionDate: getLocalIsoDate(),
          verificationStatus: 'pending',
          isSyntheticDemo: false,
        };

        const res = await persistCsvBatchToSupabase({
          fileName: 'manual-admin-entry',
          userId: authUser.id,
          totalRows: 1,
          rejectedCount: 0,
          validationErrors: [],
          accepted: [record],
        });
        if (!res.ok) {
          return { ok: false, message: res.error ?? 'Failed saving manual observation.' };
        }
        await reloadObservations();
        return {
          ok: true,
          message: 'Observation persisted to Supabase pending verification.',
        };
      },
      [adminQueueLoadError, authUser, isAdmin, isConfigured, persistenceMode, reloadObservations, validGeoNodes]
    );

  const approveObservation: MarketObservationsContextValue['approveObservation'] = useCallback(
    async (id) => {
      if (!isConfigured || !authUser || !isAdmin) {
        return {
          ok: false,
          message: 'A live Supabase session with the server-verified admin role is required to approve observations.',
        };
      }
      const res = await reviewObservationInSupabase(id, true);
      if (!res.ok) return { ok: false, message: res.error };
      await reloadObservations();
      return { ok: true };
    },
    [authUser, isAdmin, isConfigured, reloadObservations]
  );

  const rejectObservation: MarketObservationsContextValue['rejectObservation'] = useCallback(
    async (id) => {
      if (!isConfigured || !authUser || !isAdmin) {
        return {
          ok: false,
          message: 'A live Supabase session with the server-verified admin role is required to review observations.',
        };
      }
      const res = await reviewObservationInSupabase(id, false);
      if (!res.ok) return { ok: false, message: res.error };
      await reloadObservations();
      return { ok: true };
    },
    [authUser, isAdmin, isConfigured, reloadObservations]
  );

  const value = useMemo<MarketObservationsContextValue>(
    () => ({
      verifiedObservations,
      pendingObservations,
      importJobs,
      observationGeoNodes,
      loadingObservations,
      persistenceMode,
      observationLoadError,
      adminQueueLoadError,
      importCsvObservations,
      submitManualObservation,
      approveObservation,
      rejectObservation,
      reloadObservations,
    }),
    [
      verifiedObservations,
      pendingObservations,
      importJobs,
      observationGeoNodes,
      loadingObservations,
      persistenceMode,
      observationLoadError,
      adminQueueLoadError,
      importCsvObservations,
      submitManualObservation,
      approveObservation,
      rejectObservation,
      reloadObservations,
    ]
  );

  return (
    <MarketObservationsContext.Provider value={value}>
      {children}
    </MarketObservationsContext.Provider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceSessionProvider>
          <MarketObservationsProvider>{children}</MarketObservationsProvider>
        </WorkspaceSessionProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
