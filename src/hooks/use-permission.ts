import { useCallback } from "react";

import { useAuthStore } from "@/store/use-auth-store";
import type { Permission } from "@/types/auth";

/**
 * 按会话判断当前用户的权限，规则见后端 docs/permissions.md。后端是唯一的权限来源，这里只决定按钮是否显示。
 * - `can(permission, applicationId?)`：在某个应用（不传表示租户范围）具备权限。
 * - `canAnywhere(permission)`：在租户范围或任一应用具备权限，用于菜单和列表页入口。
 * - `canRelease(applicationId, environmentProtected, permission?)`：发布、回滚类操作，受保护环境还要 release:protected。
 */
export function usePermission() {
  const session = useAuthStore((state) => state.session);

  const can = useCallback(
    (permission: Permission, applicationId?: string) => {
      if (!session) {
        return false;
      }
      if (session.platformAdmin || session.permissions.includes(permission)) {
        return true;
      }
      return Boolean(
        applicationId && session.applicationPermissions[applicationId]?.includes(permission),
      );
    },
    [session],
  );

  const canAnywhere = useCallback(
    (permission: Permission) =>
      can(permission) ||
      Object.values(session?.applicationPermissions ?? {}).some((permissions) =>
        permissions.includes(permission),
      ),
    [can, session],
  );

  const canRelease = useCallback(
    (
      applicationId: string | undefined,
      environmentProtected: boolean,
      permission: Permission = "release:create",
    ) =>
      can(permission, applicationId) &&
      (!environmentProtected || can("release:protected", applicationId)),
    [can],
  );

  return { can, canAnywhere, canRelease, platformAdmin: Boolean(session?.platformAdmin) };
}
