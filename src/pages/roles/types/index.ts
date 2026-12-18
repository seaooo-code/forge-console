import type { RoleScope } from "@/api/roles";
import type { Permission } from "@/types/auth";

export type RoleFormState = {
  name: string;
  description: string;
  scope: RoleScope;
  permissions: Permission[];
};

export type TenantGrantFormState = {
  memberName: string;
  userId: string;
  roleKey: string;
  /** 0 表示永久。 */
  durationDays: number;
};
