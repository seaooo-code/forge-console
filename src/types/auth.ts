import type { APISchemas } from "@/api/client";

/** 当前租户里的用户。ID 由后端生成，和飞书身份解耦。 */
export type AuthUser = APISchemas["User"];

export type AuthTokenMeta = APISchemas["SessionToken"];

/** 权限键，清单见后端 docs/permissions.md。 */
export type Permission = APISchemas["AuthSessionResponse"]["permissions"][number];

/** 会话里展示的一条租户级授权。 */
export type SessionRole = APISchemas["SessionRole"];

/** 登录页可选的租户，以及当前可用的身份源。 */
export type LoginTenant = APISchemas["LoginTenant"];

export type AuthTenant = APISchemas["TenantSummary"];

export type AuthSession = {
  authorizedAt: string;
  /** SuperAdmin：任意租户内拥有全部权限。 */
  platformAdmin: boolean;
  /** 当前租户内的租户级授权。 */
  roles: SessionRole[];
  /** 租户级角色带来的权限，其中的应用权限对所有应用生效。 */
  permissions: Permission[];
  /** 应用级角色带来的权限，按应用 ID 分组。 */
  applicationPermissions: Record<string, Permission[]>;
  /** 签发当前会话的身份源；本地身份额外带用户名。 */
  identity: APISchemas["SessionIdentity"];
  /** 用户所属租户。 */
  homeTenant: AuthTenant;
  /** 当前所在租户。只有 SuperAdmin 切换后和 homeTenant 不同。 */
  activeTenant: AuthTenant;
  token: AuthTokenMeta;
  user: AuthUser;
};

export type AuthSessionResponse = APISchemas["AuthSessionResponse"];

export type Tenant = APISchemas["Tenant"];
