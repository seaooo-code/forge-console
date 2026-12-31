import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UserMinus, UserRound } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  fetchRoles,
  grantRole,
  revokeRoleBinding,
  roleDurationOptions,
  rolesQueryKey,
} from "@/api/roles";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { UserPicker, validatePickedUser } from "@/components/common/UserPicker";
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

import { applicationsRootQueryKey } from "../api/application-list-filters";
import type { ApplicationMemberFormState, ApplicationMemberRecord } from "../types";

const ownerRoleKey = "Owner";
const defaultRoleKey = "Developer";

const memberName = (member: ApplicationMemberRecord) =>
  member.user.name || member.userEmail || member.user.id;

/** 应用成员就是这个应用里的授权，一个人可以有多条。 */
export function ApplicationMembersTab({
  applicationId,
  canManage,
  members,
}: {
  applicationId: string;
  canManage: boolean;
  members: ApplicationMemberRecord[];
}) {
  const queryClient = useQueryClient();
  const refreshSession = useRefreshSession();
  const currentUserId = useAuthStore((state) => state.session?.user.id);
  const [isAdding, setIsAdding] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ApplicationMemberRecord | null>(null);
  const permanentOwners = members.filter(
    (member) => member.roleKey === ownerRoleKey && !member.expiresAt,
  );
  const refresh = () => queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey });

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">
          这里的角色只在这个应用里有效。一个人可以有多个角色，权限合并计算。
        </p>
        {canManage ? (
          <Button className="max-sm:w-full" onClick={() => setIsAdding(true)} type="button">
            <Plus />
            添加成员
          </Button>
        ) : null}
      </div>
      {members.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {members.map((member) => (
            <li
              className="flex items-center gap-3 rounded-[22px] bg-card p-3 text-sm lg:px-4"
              key={member.id}
            >
              <RecordTile className="bg-background max-lg:size-10">
                <UserRound />
              </RecordTile>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="m-0 break-words font-medium text-sm">
                    {memberName(member)}
                    {member.user.id === currentUserId ? "（你）" : ""}
                  </h2>
                  <Badge className="bg-background" variant="secondary">
                    {member.roleName}
                  </Badge>
                  {member.expired ? (
                    <StatusChip className="bg-background" kind="canceled">
                      已过期
                    </StatusChip>
                  ) : null}
                </div>
                <p className="m-0 mt-0.5 break-words text-muted-foreground">
                  {[
                    member.expiresAt
                      ? `${formatTime(member.expiresAt)}${member.expired ? " 已到期" : " 到期"}`
                      : "长期有效",
                    member.grantedBy?.name ? `由 ${member.grantedBy.name} 授予` : "",
                    member.source === "request" ? "来自申请" : "",
                  ]
                    .filter(Boolean)
                    .join("，")}
                </p>
              </div>
              {canManage ? (
                <Button
                  aria-label={`收回 ${memberName(member)} 的${member.roleName}`}
                  onClick={() => setRevokeTarget(member)}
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
        <PageEmptyState
          description="添加成员后，他们才能构建和发布这个应用。"
          icon={UserRound}
          title="还没有成员"
        />
      )}

      {isAdding ? (
        <ApplicationMemberDialog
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
            showToast(`已添加 ${form.user.name}`);
          }}
        />
      ) : null}
      {revokeTarget ? (
        <DeleteDialog
          blockedReason={
            permanentOwners.length === 1 && permanentOwners[0].id === revokeTarget.id
              ? "每个应用至少要有一个长期的负责人。先把别人加成负责人，再收回这个。"
              : undefined
          }
          confirmLabel="收回"
          description={
            revokeTarget.user.id === currentUserId
              ? "收回后，你会马上失去这个角色在这个应用里的权限。"
              : "收回后马上生效，对方不能再用这个角色操作这个应用。"
          }
          name={`${memberName(revokeTarget)} 的${revokeTarget.roleName}`}
          onClose={() => setRevokeTarget(null)}
          onConfirm={async () => {
            await revokeRoleBinding(revokeTarget.id);
            // 收回的可能是自己的角色，刷新会话让按钮状态跟上。
            await Promise.all([refresh(), refreshSession()]);
            setRevokeTarget(null);
            showToast(`已收回 ${memberName(revokeTarget)} 的${revokeTarget.roleName}`);
          }}
        />
      ) : null}
    </>
  );
}

function ApplicationMemberDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (form: ApplicationMemberFormState) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const { data: roles, error: rolesError } = useQuery({
    queryFn: fetchRoles,
    queryKey: rolesQueryKey,
  });
  const applicationRoles = roles?.filter((role) => role.scope === "application") ?? [];
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
  } = useForm<ApplicationMemberFormState>({
    defaultValues: { durationDays: 0, roleKey: defaultRoleKey, user: { id: "", name: "" } },
  });
  const [roleKey, durationDays] = useWatch({ control, name: ["roleKey", "durationDays"] });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="application-member-title"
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
        <FormDialogHeader title="添加成员" titleId="application-member-title" />
        <FormDialogBody className="space-y-5">
          <Field error={errors.user?.message} htmlFor="application-member-user" label="成员">
            <Controller
              control={control}
              name="user"
              render={({ field }) => (
                <UserPicker
                  id="application-member-user"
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
            hint={applicationRoles.find((role) => role.key === roleKey)?.description}
            htmlFor="application-member-role"
            label="角色"
          >
            <Controller
              control={control}
              name="roleKey"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger className="w-full" id="application-member-role">
                    <SelectValue placeholder="正在加载" />
                  </SelectTrigger>
                  <SelectContent>
                    {applicationRoles.map((role) => (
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
            htmlFor="application-member-duration"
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
                  <SelectTrigger className="w-full" id="application-member-duration">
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
          {submitError || rolesError ? (
            <Alert variant="danger">{submitError || rolesError?.message}</Alert>
          ) : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            添加
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
