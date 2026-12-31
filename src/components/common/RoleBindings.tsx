import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UserMinus, UserRound } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  fetchRoles,
  grantRole,
  type RoleBindingRecord,
  revokeRoleBinding,
  roleBindingsRootQueryKey,
  roleDurationOptions,
  rolesQueryKey,
} from "@/api/roles";
import { PageEmptyState, RecordTile } from "@/components/layout";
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
import { useAuthStore } from "@/store/use-auth-store";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import { DeleteDialog } from "./DeleteDialog";
import { Field } from "./Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "./FormDialog";
import { StatusChip } from "./StatusChip";
import { type PickedUser, UserPicker, validatePickedUser } from "./UserPicker";

type RoleGrantFormState = {
  /** 0 表示长期有效。 */
  durationDays: number;
  roleKey: string;
  user: PickedUser;
};

const bindingUserName = (binding: RoleBindingRecord) =>
  binding.user.name || binding.userEmail || binding.user.id;

/** 谁有什么角色：授予和收回。传 applicationId 时是应用成员，不传时是对所有应用生效的授权。 */
export function RoleBindings({
  addLabel,
  applicationId = "",
  bindings,
  canManage,
  defaultRoleKey,
  emptyDescription,
  getRevokeBlockedReason,
  intro,
  onChanged,
}: {
  addLabel: string;
  applicationId?: string;
  bindings: RoleBindingRecord[];
  canManage: boolean;
  defaultRoleKey: string;
  emptyDescription: string;
  /** 不能收回时返回原因。 */
  getRevokeBlockedReason?: (binding: RoleBindingRecord) => string | undefined;
  intro: ReactNode;
  onChanged?: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const refreshSession = useRefreshSession();
  const currentUserId = useAuthStore((state) => state.session?.user.id);
  const [isAdding, setIsAdding] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<RoleBindingRecord | null>(null);
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: roleBindingsRootQueryKey }),
      queryClient.invalidateQueries({ queryKey: rolesQueryKey }),
      onChanged?.(),
    ]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">{intro}</p>
        {canManage ? (
          <Button className="max-sm:w-full" onClick={() => setIsAdding(true)} type="button">
            <Plus />
            {addLabel}
          </Button>
        ) : null}
      </div>
      {bindings.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {bindings.map((binding) => (
            <li
              className="flex items-center gap-3 rounded-[22px] bg-card p-3 text-sm lg:px-4"
              key={binding.id}
            >
              <RecordTile className="bg-background max-lg:size-10">
                <UserRound />
              </RecordTile>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="m-0 break-words font-medium text-sm">
                    {bindingUserName(binding)}
                    {binding.user.id === currentUserId ? "（你）" : ""}
                  </h2>
                  <Badge className="bg-background" variant="secondary">
                    {binding.roleName}
                  </Badge>
                  {binding.expired ? (
                    <StatusChip className="bg-background" kind="canceled">
                      已过期
                    </StatusChip>
                  ) : null}
                </div>
                <p className="m-0 mt-0.5 break-words text-muted-foreground">
                  {[
                    binding.expiresAt
                      ? `${formatTime(binding.expiresAt)}${binding.expired ? " 已到期" : " 到期"}`
                      : "长期有效",
                    binding.grantedBy?.name ? `由 ${binding.grantedBy.name} 授予` : "",
                    binding.source === "request" ? "来自申请" : "",
                  ]
                    .filter(Boolean)
                    .join("，")}
                </p>
              </div>
              {canManage || binding.user.id === currentUserId ? (
                <Button
                  aria-label={`收回 ${bindingUserName(binding)} 的${binding.roleName}`}
                  onClick={() => setRevokeTarget(binding)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <UserMinus />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <PageEmptyState description={emptyDescription} icon={UserRound} title="还没有人" />
      )}

      {isAdding ? (
        <RoleGrantDialog
          applicationId={applicationId}
          defaultRoleKey={defaultRoleKey}
          title={addLabel}
          onClose={() => setIsAdding(false)}
          onSubmit={async (form) => {
            await grantRole({
              applicationId,
              durationDays: form.durationDays,
              roleKey: form.roleKey,
              userId: form.user.id,
            });
            await refresh();
            setIsAdding(false);
            showToast(`已授予 ${form.user.name}`);
          }}
        />
      ) : null}
      {revokeTarget ? (
        <DeleteDialog
          blockedReason={getRevokeBlockedReason?.(revokeTarget)}
          confirmLabel="收回"
          description={
            revokeTarget.user.id === currentUserId
              ? "收回后，你会马上失去这个角色的权限。"
              : "收回后马上生效，之后可以重新授予。"
          }
          name={`${bindingUserName(revokeTarget)} 的${revokeTarget.roleName}`}
          onClose={() => setRevokeTarget(null)}
          onConfirm={async () => {
            await revokeRoleBinding(revokeTarget.id);
            // 收回的可能是自己的角色，刷新会话让按钮状态跟上。
            await Promise.all([refresh(), refreshSession()]);
            setRevokeTarget(null);
            showToast(`已收回 ${bindingUserName(revokeTarget)} 的${revokeTarget.roleName}`);
          }}
        />
      ) : null}
    </>
  );
}

function RoleGrantDialog({
  applicationId,
  defaultRoleKey,
  onClose,
  onSubmit,
  title,
}: {
  applicationId: string;
  defaultRoleKey: string;
  onClose: () => void;
  onSubmit: (form: RoleGrantFormState) => Promise<void>;
  title: string;
}) {
  const [submitError, setSubmitError] = useState("");
  const { data: roles, error: rolesError } = useQuery({
    queryFn: fetchRoles,
    queryKey: rolesQueryKey,
  });
  const scope = applicationId ? "application" : "tenant";
  const options = roles?.filter((role) => role.scope === scope) ?? [];
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
  } = useForm<RoleGrantFormState>({
    defaultValues: { durationDays: 0, roleKey: defaultRoleKey, user: { id: "", name: "" } },
  });
  const [roleKey, durationDays] = useWatch({ control, name: ["roleKey", "durationDays"] });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="role-grant-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          setSubmitError("");
          try {
            await onSubmit(form);
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有添加成功，请重试");
          }
        })}
      >
        <FormDialogHeader title={title} titleId="role-grant-title" />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.user?.message}
            hint="不能给自己授权"
            htmlFor="role-grant-user"
            label="成员"
          >
            <Controller
              control={control}
              name="user"
              render={({ field }) => (
                <UserPicker
                  id="role-grant-user"
                  inputRef={field.ref}
                  invalid={Boolean(errors.user)}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
              rules={{ validate: validatePickedUser }}
            />
          </Field>
          <Field
            hint={options.find((role) => role.key === roleKey)?.description}
            htmlFor="role-grant-role"
            label="角色"
          >
            <Controller
              control={control}
              name="roleKey"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger className="w-full" id="role-grant-role">
                    <SelectValue placeholder="正在加载" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((role) => (
                      <SelectItem key={role.key} value={role.key}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field
            hint={durationDays ? "到期后自动收回" : undefined}
            htmlFor="role-grant-duration"
            label="有效期"
          >
            <Controller
              control={control}
              name="durationDays"
              render={({ field }) => (
                <Select
                  onValueChange={(value) => field.onChange(Number(value))}
                  value={String(field.value)}
                >
                  <SelectTrigger className="w-full" id="role-grant-duration">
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
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={
            submitError || rolesError ? (
              <Alert variant="danger">{submitError || rolesError?.message}</Alert>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {applicationId ? "添加" : "授予"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
