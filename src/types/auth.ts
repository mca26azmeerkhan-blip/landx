export type UserRole = 'buyer_investor' | 'owner' | 'builder' | 'admin';

export type RoleApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface UserRoleContext {
  id: string;
  displayName: string;
  email: string | null;
  baseRole: 'buyer_investor';
  activeRole: UserRole;
  ownerApproval: RoleApprovalStatus;
  builderApproval: RoleApprovalStatus;
  isAuthenticated: boolean;
}

export interface RoleDefinition {
  role: UserRole;
  label: string;
  summary: string;
  approvalRule: string;
  capabilities: string[];
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  buyer_investor: {
    role: 'buyer_investor',
    label: 'Buyer / Investor',
    summary: 'Default role assigned automatically to every new LANDX account.',
    approvalRule: 'Default on signup (no elevated privileges).',
    capabilities: [
      'Explore public market indices, localities, and verified listings',
      'Use investment calculators and side-by-side comparison',
      'Maintain watchlists, saved scenarios, and submit enquiries',
    ],
  },
  owner: {
    role: 'owner',
    label: 'Property Owner',
    summary: 'Individual property owners listing homes, commercial units, or plots.',
    approvalRule: 'Requires admin review of identity & ownership documents before publishing.',
    capabilities: [
      'Create draft listings with private ownership documentation',
      'Track verification review status and withdraw listings',
      'Respond only to enquiries tied to their own properties',
    ],
  },
  builder: {
    role: 'builder',
    label: 'Builder / Developer',
    summary: 'Real estate developers publishing RERA-registered projects and unit inventory.',
    approvalRule: 'Requires verified company registration & MahaRERA review by admin.',
    capabilities: [
      'Register developer company profile & private compliance documents',
      'Manage projects, floor plans, unit inventory, and construction status',
      'View project-specific buyer enquiries',
    ],
  },
  admin: {
    role: 'admin',
    label: 'Platform Admin',
    summary: 'Platform governance, verification, market observation approval, and audit oversight.',
    approvalRule: 'Strictly server-provisioned only. Users can never self-grant admin permissions.',
    capabilities: [
      'Approve or reject owner/builder verifications and property listings',
      'Import CSV market data, approve observations, and trigger index calculations',
      'Inspect immutable audit logs and data ingestion provenance',
    ],
  },
};
