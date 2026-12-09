import type { ApprovalStatus } from './enums';
import type { AuthGroupSummary } from '../authorization/types';

export interface UserWithProfile {
  id: string;
  email: string;
  tenantId: string | null;
  tenantSlug: string | null;
  approvalStatus: ApprovalStatus;
  groups: AuthGroupSummary[];
  permissions: string[];
  profile: {
    fullName: string;
    phone: string | null;
    theme: Record<string, unknown> | null;
    brandImage: string | null;
    profileImage: string | null;
    companyWebsite: string | null;
    companyName: string | null;
    companySlogan: string | null;
  };
}
