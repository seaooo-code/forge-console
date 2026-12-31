import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserCog } from "lucide-react";
import { useState } from "react";

import {
  deleteRole,
  fetchPermissions,
  fetchRoleBindings,
  fetchRoles,
  permissionsQueryKey,
  type RoleRecord,
  type RoleScope,
  roleBindingsQueryKey,
  rolesQueryKey,
} from "@/api/roles";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { RoleBindings } from "@/components/common/RoleBindings";
import { EntityCard, EntityList, PageErrorState, PageFrame } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";

import { RoleFormDialog } from "./components/RoleFormDialog";
import { RolePermissionsDialog } from "./components/RolePermissionsDialog";

const scopeGroups: { scope: RoleScope; title: string }[] = [
  { scope: "tenant", title: "对所有应用生效" },
  { scope: "application", title: "只在被授予的应用里生效" },
];

/** 角色和对所有应用生效的授权。规则见后端 docs/permissions.md。 */
export function RolesPage() {
  const queryClient = useQueryClient();
  const canManage = usePermission().can("role:manage");
  const rolesQuery = useQuery({ queryFn: fetchRoles, queryKey: rolesQueryKey });
  const { data: permissions = [] } = useQuery({
    queryFn: fetchPermissions,
    queryKey: permissionsQueryKey,
  });
  const bindingsQuery = useQuery({
    queryFn: () => fetchRoleBindings(),
    queryKey: roleBindingsQueryKey(),
  });
  const [dialog, setDialog] = useState<
    { kind: "create" } | { kind: "delete" | "edit" | "permissions"; role: RoleRecord } | null
  >(null);
  const roles = rolesQuery.data;
  const bindings = bindingsQuery.data;

  return (
    <>
      <PageFrame
        actions={
          canManage ? (
            <Button onClick={() => setDialog({ kind: "create" })} size="lg" type="button">
              <Plus />
              新建角色
            </Button>
          ) : null
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="角色是一组权限，授予某个人后生效"
        title="角色"
      >
        <Tabs className="gap-4" defaultValue="roles">
          <TabsList className="max-lg:w-full">
            <TabsTrigger value="roles">角色{roles ? ` ${roles.length}` : ""}</TabsTrigger>
            <TabsTrigger value="bindings">
              平台级授权{bindings ? ` ${bindings.length}` : ""}
            </TabsTrigger>
          </TabsList>
          <TabsContent className="grid gap-6" value="roles">
            {scopeGroups.map((group, index) =>
              // 还没加载完或加载失败时，两组只显示一份占位。
              roles || !index ? (
                <section key={group.scope}>
                  {roles ? (
                    <h2 className="m-0 mb-3 font-semibold text-base">{group.title}</h2>
                  ) : null}
                  <EntityList
                    empty={<p className="m-0 text-muted-foreground text-sm">还没有这类角色</p>}
                    errorTitle="角色加载失败"
                    items={roles?.filter((role) => role.scope === group.scope)}
                    query={rolesQuery}
                  >
                    {(role) => (
                      <EntityCard
                        actions={
                          <>
                            <Button
                              aria-label={`看 ${role.name} 的权限`}
                              onClick={() => setDialog({ kind: "permissions", role })}
                              type="button"
                              variant="outline"
                            >
                              {role.permissions.length} 项权限
                            </Button>
                            {canManage && !role.builtin ? (
                              <>
                                <Button
                                  aria-label={`编辑 ${role.name}`}
                                  onClick={() => setDialog({ kind: "edit", role })}
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                >
                                  <Pencil />
                                </Button>
                                <Button
                                  aria-label={`删除 ${role.name}`}
                                  onClick={() => setDialog({ kind: "delete", role })}
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                >
                                  <Trash2 />
                                </Button>
                              </>
                            ) : null}
                          </>
                        }
                        icon={UserCog}
                        key={role.key}
                        status={
                          role.builtin ? (
                            <Badge className="bg-background" variant="secondary">
                              内置
                            </Badge>
                          ) : null
                        }
                        sub={[
                          role.description,
                          role.bindingCount ? `已授予 ${role.bindingCount} 次` : "还没有授予过",
                        ]
                          .filter(Boolean)
                          .join("，")}
                        title={role.name}
                      />
                    )}
                  </EntityList>
                </section>
              ) : null,
            )}
          </TabsContent>
          <TabsContent value="bindings">
            {bindings ? (
              <RoleBindings
                addLabel="授予角色"
                bindings={bindings}
                canManage={canManage}
                defaultRoleKey="Auditor"
                emptyDescription="管理员可以在这里授予，其他人可以到“权限申请”里申请。"
                intro="这些角色对所有应用生效。只在一个应用里生效的角色，在应用的“成员”里授予。"
              />
            ) : bindingsQuery.error ? (
              <PageErrorState
                message={bindingsQuery.error.message}
                onRetry={() => void bindingsQuery.refetch()}
                title="授权加载失败"
              />
            ) : (
              <div className="h-30 animate-pulse rounded-[22px] bg-card" />
            )}
          </TabsContent>
        </Tabs>
      </PageFrame>

      {dialog?.kind === "create" || dialog?.kind === "edit" ? (
        <RoleFormDialog
          onClose={() => setDialog(null)}
          onSaved={(saved) => {
            setDialog(null);
            showToast(`角色 ${saved.name} 已保存`);
          }}
          permissions={permissions}
          role={dialog.kind === "edit" ? dialog.role : null}
        />
      ) : null}
      {dialog?.kind === "permissions" ? (
        <RolePermissionsDialog
          onClose={() => setDialog(null)}
          permissions={permissions}
          role={dialog.role}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          blockedReason={
            dialog.role.bindingCount
              ? `它还有 ${dialog.role.bindingCount} 条授权，要先收回。`
              : undefined
          }
          description="现在没有人拥有它，删除后不能恢复。"
          name={dialog.role.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteRole(dialog.role.key);
            await queryClient.invalidateQueries({ queryKey: rolesQueryKey });
            setDialog(null);
            showToast(`角色 ${dialog.role.name} 已删除`);
          }}
        />
      ) : null}
    </>
  );
}
