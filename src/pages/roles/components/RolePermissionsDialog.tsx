import type { PermissionInfo, RoleRecord } from "@/api/roles";
import { Modal, ModalFooter, ModalHeader } from "@/components/common/Modal";
import { Button } from "@/components/ui/button";

import { groupPermissions } from "../utils";

/** 看一个角色有哪些权限。 */
export function RolePermissionsDialog({
  onClose,
  permissions,
  role,
}: {
  onClose: () => void;
  permissions: PermissionInfo[];
  role: RoleRecord;
}) {
  const granted = permissions.filter((permission) => role.permissions.includes(permission.key));

  return (
    <Modal
      className="flex max-h-[85dvh] max-w-lg flex-col"
      describedBy="role-permissions-description"
      isOpen
      labelledBy="role-permissions-title"
      onClose={onClose}
    >
      <ModalHeader
        description={role.description || "没有说明"}
        descriptionId="role-permissions-description"
        title={`${role.name} 的权限`}
        titleId="role-permissions-title"
      />
      <div className="mt-4 grid min-h-0 gap-3 overflow-y-auto">
        {granted.length ? (
          groupPermissions(granted).map((group) => (
            <section className="rounded-xl bg-card p-4" key={group.name}>
              <h3 className="m-0 mb-2 font-semibold text-sm">{group.name}</h3>
              <ul className="m-0 grid list-none gap-2 p-0 text-sm">
                {group.items.map((permission) => (
                  <li key={permission.key}>
                    {permission.name}
                    <span className="block text-muted-foreground text-xs">
                      {permission.description}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p className="m-0 text-muted-foreground text-sm">只能查看，没有其他权限。</p>
        )}
      </div>
      <ModalFooter>
        <Button onClick={onClose} type="button">
          知道了
        </Button>
      </ModalFooter>
    </Modal>
  );
}
