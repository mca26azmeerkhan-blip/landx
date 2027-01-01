import { getSupabaseClient } from '@/lib/supabase';
import type { UserRole } from '@/types/auth';
import type {
  AuthActionResult,
  SellerRoleRequestRecord,
  UserProfileRecord,
} from '@/hooks/useAuth';

export async function fetchUserProfileAndRoles(userId: string): Promise<{
  profile: UserProfileRecord | null;
  roles: UserRole[];
  requests: SellerRoleRequestRecord[];
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { profile: null, roles: ['buyer_investor'], requests: [] };
  }

  const [profileRes, rolesRes, reqRes] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('user_roles').select('role, revoked_at').eq('user_id', userId),
    client
      .from('seller_role_requests')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  const profile: UserProfileRecord | null = profileRes.data
    ? {
        id: profileRes.data.id,
        fullName: profileRes.data.full_name,
        email: profileRes.data.email,
        phone: profileRes.data.phone,
        preferredAreaUnit: profileRes.data.preferred_area_unit,
      }
    : null;

  const activeRoles = (rolesRes.data ?? [])
    .filter((r) => r.revoked_at === null)
    .map((r) => r.role);

  const roles: UserRole[] = activeRoles.length > 0 ? activeRoles : ['buyer_investor'];

  const requests: SellerRoleRequestRecord[] = (reqRes.data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    requestedRole: row.requested_role,
    organizationName: row.organization_name,
    reraRegistrationNo: row.rera_registration_no,
    evidenceNotes: row.evidence_notes,
    status: row.status,
    reviewerNotes: row.reviewer_notes,
    createdAt: row.created_at,
  }));

  return { profile, roles, requests };
}

export async function fetchAllPendingRoleRequests(): Promise<{
  ok: boolean;
  requests: SellerRoleRequestRecord[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, requests: [], error: 'Supabase is not configured.' };

  const { data, error } = await client
    .from('seller_role_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) {
    return { ok: false, requests: [], error: error?.message ?? 'Could not load role review requests.' };
  }
  return { ok: true, requests: data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    requestedRole: row.requested_role,
    organizationName: row.organization_name,
    reraRegistrationNo: row.rera_registration_no,
    evidenceNotes: row.evidence_notes,
    status: row.status,
    reviewerNotes: row.reviewer_notes,
    createdAt: row.created_at,
  })) };
}

export async function adminReviewRoleRequestDb(
  requestId: string,
  approve: boolean,
  reviewerNotes?: string
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Supabase is not configured.' };
  }

  const { error } = await client.rpc('fn_admin_review_role_request', {
    p_request_id: requestId,
    p_approve: approve,
    p_reviewer_notes: reviewerNotes ?? null,
  });

  if (error) {
    return { ok: false, message: error.message };
  }
  return {
    ok: true,
    message: approve ? 'Role verification approved.' : 'Role request rejected.',
  };
}
