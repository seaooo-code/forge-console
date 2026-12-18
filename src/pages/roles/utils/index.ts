import type { PermissionInfo } from "@/api/roles";

/** 按清单里的分组聚合权限，保持清单顺序。 */
export function groupPermissions(permissions: PermissionInfo[]) {
  const groups: { name: string; items: PermissionInfo[] }[] = [];
  for (const permission of permissions) {
    const group = groups.find((item) => item.name === permission.group);
    if (group) {
      group.items.push(permission);
    } else {
      groups.push({ items: [permission], name: permission.group });
    }
  }
  return groups;
}
