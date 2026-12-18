import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Controller } from "react-hook-form";

import {
  type AssignableUser,
  resolveAssignableUser,
  searchAssignableUsers,
} from "@/api/feishu-user-search";
import { fetchRoles, formatRoleExpiry, roleDurationOptions, rolesQueryKey } from "@/api/roles";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { OwnerPicker } from "@/components/common/OwnerPicker";
import { SectionCard } from "@/components/layout";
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
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/use-auth-store";

import { useApplicationMembers } from "../hooks";
import type { ApplicationMemberRecord } from "../types";
import { memberDisplayName } from "../utils";

type ApplicationMembersSectionProps = {
  applicationId: string;
  canManageMembers: boolean;
  members: ApplicationMemberRecord[];
  refreshApplicationDetail: () => Promise<void>;
};

export function ApplicationMembersSection({
  applicationId,
  canManageMembers,
  members,
  refreshApplicationDetail,
}: ApplicationMembersSectionProps) {
  const currentUserId = useAuthStore((state) => state.session?.user.id);
  const { data: roles = [] } = useQuery({ queryFn: fetchRoles, queryKey: rolesQueryKey });
  const applicationRoles = roles.filter((role) => role.scope === "application");
  const {
    deleteMemberTarget,
    handleAddMember,
    handleConfirmDeleteMember,
    isMutatingMember,
    memberFormControl,
    memberFormErrors,
    memberActionError,
    selectedMemberUserId,
    setDeleteMemberTarget,
    setMemberActionError,
    setMemberFormValue,
  } = useApplicationMembers(applicationId, canManageMembers, refreshApplicationDetail);
  const memberCount = new Set(members.map((member) => member.user.id)).size;

  return (
    <>
      <SectionCard
        title="成员权限"
        description="成员即该应用的应用级角色。同一个人可以有多个角色，权限取并集；角色的权限在「角色与权限」里查看"
        actions={
          <Badge variant="outline" className="text-muted-foreground">
            {memberCount} 人
          </Badge>
        }
      >
        <div className="space-y-3">
          {canManageMembers ? (
            <form className="space-y-2" onSubmit={handleAddMember}>
              <div className="grid gap-2 md:grid-cols-[1fr_9rem_7rem_auto]">
                <Controller
                  control={memberFormControl}
                  name="memberName"
                  rules={{
                    validate: () => Boolean(selectedMemberUserId) || "请选择成员",
                  }}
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
                        setMemberFormValue("userId", "", { shouldValidate: true });
                      }}
                      onSelect={async (user) => {
                        // 通讯录里的人先换成当前租户的 Forge 用户。
                        const resolved = await resolveAssignableUser(user as AssignableUser);
                        setMemberFormValue("memberName", resolved.name, { shouldDirty: true });
                        setMemberFormValue("userId", resolved.id, { shouldValidate: true });
                      }}
                    />
                  )}
                />
                <Controller
                  control={memberFormControl}
                  name="roleKey"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-full" aria-label="角色">
                        <SelectValue />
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
                <Controller
                  control={memberFormControl}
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
                  disabled={!selectedMemberUserId || isMutatingMember}
                  loading={isMutatingMember}
                >
                  <Plus className="size-4" />
                  授予
                </Button>
              </div>
              {memberFormErrors.memberName ? (
                <div className="text-destructive text-xs">
                  {memberFormErrors.memberName.message}
                </div>
              ) : null}
            </form>
          ) : null}
          {memberActionError ? <Alert variant="danger">{memberActionError}</Alert> : null}
          {members.map((member) => (
            <MemberRow
              key={member.id}
              canRevoke={canManageMembers || member.user.id === currentUserId}
              disabled={isMutatingMember}
              member={member}
              onDelete={(target) => {
                setMemberActionError("");
                setDeleteMemberTarget(target);
              }}
            />
          ))}
        </div>
      </SectionCard>

      <ConfirmDialog
        isOpen={deleteMemberTarget !== null}
        isPending={isMutatingMember}
        title="收回角色"
        description={
          deleteMemberTarget
            ? `确认收回「${memberDisplayName(deleteMemberTarget)}」在该应用的「${deleteMemberTarget.roleName}」角色？`
            : ""
        }
        confirmLabel="收回"
        tone="danger"
        onCancel={() => {
          if (isMutatingMember) {
            return;
          }
          setDeleteMemberTarget(null);
          setMemberActionError("");
        }}
        onConfirm={() => {
          void handleConfirmDeleteMember();
        }}
      >
        {memberActionError ? <Alert variant="danger">{memberActionError}</Alert> : null}
      </ConfirmDialog>
    </>
  );
}

function MemberRow({
  canRevoke,
  disabled,
  member,
  onDelete,
}: {
  canRevoke: boolean;
  disabled: boolean;
  member: ApplicationMemberRecord;
  onDelete: (member: ApplicationMemberRecord) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-md bg-surface-2 px-3 py-2.5",
        member.expired && "opacity-60",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <MemberAvatar member={member} />
        <div className="min-w-0">
          <div className="truncate font-semibold text-foreground text-sm">
            {memberDisplayName(member)}
          </div>
          <div className="mt-0.5 truncate text-muted-foreground text-xs">
            {formatRoleExpiry(member.expiresAt, member.expired)}
            {member.grantedBy ? ` · ${member.grantedBy.name} 授予` : ""}
            {member.source === "request" ? " · 申请通过" : ""}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant="outline" className="bg-info-soft text-info">
          {member.roleName}
        </Badge>
        {canRevoke ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8 text-destructive hover:bg-destructive-soft hover:text-destructive"
            disabled={disabled}
            aria-label="收回角色"
            onClick={() => onDelete(member)}
          >
            <Trash2 className="size-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function MemberAvatar({ member }: { member: ApplicationMemberRecord }) {
  const name = memberDisplayName(member);
  if (member.user.avatarUrl) {
    return (
      <img src={member.user.avatarUrl} alt={name} className="size-8 rounded-full object-cover" />
    );
  }

  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-xs">
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
