import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  deleteRole,
  fetchPermissions,
  fetchRoles,
  type PermissionInfo,
  permissionsQueryKey,
  type RoleRecord,
  roleScopeLabels,
  rolesQueryKey,
} from "@/api/roles";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorMessage, ListHeader, SummaryStats } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/use-permission";

import { RoleFormDrawer } from "./components/RoleFormDrawer";
import { TenantBindingsSection } from "./components/TenantBindingsSection";
import { groupPermissions } from "./utils";

/** 角色与权限：查看内置角色和权限清单，管理自定义角色和租户级授权。规则见后端 docs/permissions.md。 */
export function RolesPage() {
  const queryClient = useQueryClient();
  const canManage = usePermission().can("role:manage");
  const [editing, setEditing] = useState<RoleRecord | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleRecord | null>(null);
  const [message, setMessage] = useState("");
  const rolesQuery = useQuery({ queryFn: fetchRoles, queryKey: rolesQueryKey });
  const permissionsQuery = useQuery({ queryFn: fetchPermissions, queryKey: permissionsQueryKey });
  const deleteMutation = useMutation({
    mutationFn: (role: RoleRecord) => deleteRole(role.key),
    onSuccess: async (_, role) => {
      setDeleteTarget(null);
      setMessage(`角色「${role.name}」已删除。`);
      await queryClient.invalidateQueries({ queryKey: rolesQueryKey });
    },
  });
  const roles = rolesQuery.data;
  const permissions = permissionsQuery.data ?? [];
  const customCount = roles?.filter((role) => !role.builtin).length ?? 0;

  return (
    <>
      <div className="flex flex-col gap-5">
        <ListHeader
          title="角色与权限"
          summary={
            <SummaryStats
              items={[
                { id: "total", label: "个角色", value: roles ? roles.length : "-" },
                { id: "custom", label: "个自定义", value: roles ? customCount : "-" },
              ]}
            />
          }
          actions={
            <Button
              type="button"
              disabled={!canManage}
              onClick={() => {
                setMessage("");
                setEditing("new");
              }}
            >
              <Plus />
              新建角色
            </Button>
          }
        />
        <p className="-mt-2 m-0 text-muted-foreground text-sm">
          角色是权限的组合。租户级角色在整个租户生效，应用级角色只在被授予的应用生效；受保护环境的发布还需要「受保护环境」权限。
        </p>
        {message ? <Alert variant="success">{message}</Alert> : null}

        <Tabs defaultValue="roles">
          <TabsList>
            <TabsTrigger value="roles">角色</TabsTrigger>
            <TabsTrigger value="bindings">租户级授权</TabsTrigger>
          </TabsList>
          <TabsContent value="roles" className="mt-5">
            {!roles ? (
              rolesQuery.isError ? (
                <ErrorMessage error={rolesQuery.error} onRetry={() => void rolesQuery.refetch()} />
              ) : (
                <div className="h-64 animate-pulse rounded-xl bg-muted" />
              )
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {roles.map((role) => (
                  <RoleCard
                    key={role.key}
                    role={role}
                    permissions={permissions}
                    canManage={canManage}
                    onEdit={() => {
                      setMessage("");
                      setEditing(role);
                    }}
                    onDelete={() => {
                      deleteMutation.reset();
                      setDeleteTarget(role);
                    }}
                  />
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="bindings" className="mt-5">
            <TenantBindingsSection
              canManage={canManage}
              tenantRoles={roles?.filter((role) => role.scope === "tenant") ?? []}
            />
          </TabsContent>
        </Tabs>
      </div>

      {editing ? (
        <RoleFormDrawer
          role={editing === "new" ? null : editing}
          permissions={permissions}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setMessage(`角色「${saved.name}」已${editing === "new" ? "创建" : "保存"}。`);
            setEditing(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        isPending={deleteMutation.isPending}
        title="删除角色"
        description={
          deleteTarget
            ? `确认删除角色「${deleteTarget.name}」？有授权或待审批申请时不能删除，需先收回。`
            : ""
        }
        confirmLabel="删除角色"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget);
          }
        }}
      >
        {deleteMutation.error ? (
          <Alert variant="danger">{deleteMutation.error.message}</Alert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}

function RoleCard({
  canManage,
  onDelete,
  onEdit,
  permissions,
  role,
}: {
  canManage: boolean;
  onDelete: () => void;
  onEdit: () => void;
  permissions: PermissionInfo[];
  role: RoleRecord;
}) {
  const granted = permissions.filter((permission) => role.permissions.includes(permission.key));

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-edge">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground text-sm">{role.name}</span>
            <Badge variant={role.scope === "tenant" ? "warning" : "info"}>
              {roleScopeLabels[role.scope]}
            </Badge>
            {role.builtin ? <Badge variant="neutral">内置</Badge> : null}
          </div>
          <p className="m-0 mt-1 text-muted-foreground text-xs">
            {role.description || "无说明"} · {role.bindingCount} 条授权
          </p>
        </div>
        {!role.builtin && canManage ? (
          <div className="flex shrink-0 gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="编辑角色"
              onClick={onEdit}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 text-destructive hover:bg-destructive-soft hover:text-destructive"
              aria-label="删除角色"
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>
      <div className="space-y-2">
        {groupPermissions(granted).map((group) => (
          <div key={group.name} className="flex items-start gap-1.5">
            <span className="w-8 shrink-0 pt-0.5 text-faint text-xs">{group.name}</span>
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {group.items.map((permission) => (
                <span
                  key={permission.key}
                  className="rounded-md bg-surface-2 px-1.5 py-0.5 text-foreground text-xs"
                  title={`${permission.key}：${permission.description}`}
                >
                  {permission.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
