import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  type AssignableUser,
  resolveAssignableUser,
  searchAssignableUsers,
} from "@/api/feishu-user-search";
import {
  fetchRoleBindings,
  formatRoleExpiry,
  grantRole,
  type RoleBindingRecord,
  type RoleRecord,
  revokeRoleBinding,
  roleBindingsQueryKey,
  roleDurationOptions,
  rolesQueryKey,
} from "@/api/roles";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { OwnerPicker } from "@/components/common/OwnerPicker";
import { EmptyState } from "@/components/common/StateBlock";
import { ErrorMessage, SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRefreshSession } from "@/hooks/use-refresh-session";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/use-auth-store";

import type { TenantGrantFormState } from "../types";

type TenantBindingsSectionProps = {
  canManage: boolean;
  tenantRoles: RoleRecord[];
};

const defaultGrantForm: TenantGrantFormState = {
  durationDays: 0,
  memberName: "",
  roleKey: "TenantAdmin",
  userId: "",
};

/** 租户级授权：授予、收回租户级角色。应用级角色在应用详情的「成员」里管理。 */
export function TenantBindingsSection({ canManage, tenantRoles }: TenantBindingsSectionProps) {
  const queryClient = useQueryClient();
  const refreshSession = useRefreshSession();
  const currentUserId = useAuthStore((state) => state.session?.user.id);
  const [revokeTarget, setRevokeTarget] = useState<RoleBindingRecord | null>(null);
  const {
    data: bindings,
    error,
    isError,
    refetch,
  } = useQuery({ queryFn: () => fetchRoleBindings(), queryKey: roleBindingsQueryKey() });
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<TenantGrantFormState>({ defaultValues: defaultGrantForm });
  const selectedUserId = watch("userId");
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: roleBindingsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: rolesQueryKey }),
    ]);
  const grantMutation = useMutation({
    mutationFn: (form: TenantGrantFormState) =>
      grantRole({ durationDays: form.durationDays, roleKey: form.roleKey, userId: form.userId }),
    onSuccess: async () => {
      reset(defaultGrantForm);
      await invalidate();
    },
  });
  const revokeMutation = useMutation({
    mutationFn: (binding: RoleBindingRecord) => revokeRoleBinding(binding.id),
    onSuccess: async () => {
      setRevokeTarget(null);
      await Promise.all([invalidate(), refreshSession()]);
    },
  });

  return (
    <>
      <SectionCard
        title="租户级授权"
        description="租户管理员、发布管理员、审计员等租户级角色。应用级角色在应用详情的「成员」里授予"
      >
        <div className="space-y-3">
          {canManage ? (
            <form
              className="space-y-2"
              onSubmit={handleSubmit((form) => grantMutation.mutate(form))}
            >
              <div className="grid gap-2 md:grid-cols-[1fr_10rem_7rem_auto]">
                <Controller
                  control={control}
                  name="memberName"
                  rules={{ validate: () => Boolean(selectedUserId) || "请选择成员" }}
                  render={({ field }) => (
                    <OwnerPicker
                      value={field.value}
                      inputName={field.name}
                      inputRef={field.ref}
                      placeholder="搜索成员姓名、邮箱或账号"
                      searchUsers={searchAssignableUsers}
                      onBlur={field.onBlur}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue("userId", "", { shouldValidate: true });
                      }}
                      onSelect={async (user) => {
                        // 通讯录里的人先换成当前租户的 Forge 用户。
                        const resolved = await resolveAssignableUser(user as AssignableUser);
                        setValue("memberName", resolved.name, { shouldDirty: true });
                        setValue("userId", resolved.id, { shouldValidate: true });
                      }}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="roleKey"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-full" aria-label="角色">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {tenantRoles.map((role) => (
                          <SelectItem key={role.key} value={role.key}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Controller
                  control={control}
                  name="durationDays"
                  render={({ field }) => (
                    <Select
                      value={String(field.value)}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <SelectTrigger className="w-full" aria-label="期限">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roleDurationOptions.map((option) => (
                          <SelectItem key={option.value} value={String(option.value)}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Button
                  type="submit"
                  disabled={!selectedUserId || grantMutation.isPending}
                  loading={grantMutation.isPending}
                >
                  <Plus className="size-4" />
                  授予
                </Button>
              </div>
              {errors.memberName ? (
                <div className="text-destructive text-xs">{errors.memberName.message}</div>
              ) : null}
              {grantMutation.error ? (
                <Alert variant="danger">{grantMutation.error.message}</Alert>
              ) : null}
            </form>
          ) : null}

          {!bindings ? (
            isError ? (
              <ErrorMessage error={error} onRetry={() => void refetch()} />
            ) : (
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
            )
          ) : bindings.length === 0 ? (
            <EmptyState
              title="还没有租户级授权"
              description="租户管理员可以在这里授予角色，其他人可以在「权限申请」里申请。"
            />
          ) : (
            bindings.map((binding) => (
              <div
                key={binding.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md bg-surface-2 px-3 py-2.5",
                  binding.expired && "opacity-60",
                )}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground text-sm">
                    {binding.user.name || binding.userEmail || binding.user.id}
                  </div>
                  <div className="mt-0.5 truncate text-muted-foreground text-xs">
                    {formatRoleExpiry(binding.expiresAt, binding.expired)}
                    {binding.grantedBy ? ` · ${binding.grantedBy.name} 授予` : ""}
                    {binding.source === "request" ? " · 申请通过" : ""}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="info">{binding.roleName}</Badge>
                  {canManage || binding.user.id === currentUserId ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 text-destructive hover:bg-destructive-soft hover:text-destructive"
                      aria-label="收回角色"
                      onClick={() => {
                        revokeMutation.reset();
                        setRevokeTarget(binding);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </SectionCard>

      <ConfirmDialog
        isOpen={revokeTarget !== null}
        isPending={revokeMutation.isPending}
        title="收回角色"
        description={
          revokeTarget
            ? `确认收回「${revokeTarget.user.name || revokeTarget.user.id}」的「${revokeTarget.roleName}」角色？`
            : ""
        }
        confirmLabel="收回"
        tone="danger"
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) {
            revokeMutation.mutate(revokeTarget);
          }
        }}
      >
        {revokeMutation.error ? (
          <Alert variant="danger">{revokeMutation.error.message}</Alert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
