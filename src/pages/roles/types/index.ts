import type { RoleScope } from "@/api/roles";
import type { Permission } from "@/types/auth";

export type RoleFormState = {
  name: string;
  description: string;
  scope: RoleScope;
  permissions: Permission[];
};
