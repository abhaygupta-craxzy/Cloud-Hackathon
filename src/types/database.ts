export type TenantStatus = "active" | "suspended";
export type MembershipRole = "owner" | "member";
export type ThemePreference = "system" | "light" | "dark";
export type MembershipStatus = "active" | "suspended";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  organization_type: string;
  status: TenantStatus;
  storage_limit: number;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  is_platform_admin: boolean;
  theme_preference?: ThemePreference;
  created_at: string;
}

export interface Membership {
  id: string;
  tenant_id: string;
  user_id: string;
  role: MembershipRole;
  status: MembershipStatus;
  created_at: string;
}

export interface Folder {
  id: string;
  tenant_id: string;
  name: string;
  parent_folder_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface VaultFile {
  id: string;
  tenant_id: string;
  folder_id: string | null;
  original_name: string;
  storage_path: string;
  mime_type: string;
  file_type: string;
  file_size: number;
  uploaded_by: string | null;
  current_version_id?: string | null;
  version_count?: number;
  created_at: string;
  updated_at: string;
  uploader?: {
    full_name: string;
    email: string;
  } | null;
}

export interface ActivityLog {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: {
    full_name: string;
    email: string;
  } | null;
}

export interface Invitation {
  id: string;
  tenant_id: string;
  email: string;
  role: MembershipRole;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface TenantContext {
  userId: string;
  email: string;
  profile: Profile;
  tenant: Tenant | null;
  membership: Membership | null;
  isPlatformAdmin: boolean;
}

