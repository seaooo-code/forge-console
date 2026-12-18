import type { Permission } from "@/types/auth";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: NavIconName;
  /** 只对在租户范围或任一应用具备该权限的用户显示。 */
  permission?: Permission;
  /** 右侧角标，例如待我审批的申请数，0 不显示。 */
  badge?: number;
};

export type NavGroup = {
  /** 分组标题；首组为主菜单，不显示标题。 */
  label?: string;
  items: NavItem[];
};

export type NavIconName =
  | "accessToken"
  | "app"
  | "auditLog"
  | "build"
  | "buildAdapter"
  | "codeSource"
  | "environment"
  | "feishuTenant"
  | "accessRequest"
  | "module"
  | "overview"
  | "releaseRecord"
  | "role"
  | "storage"
  | "testPlan";
