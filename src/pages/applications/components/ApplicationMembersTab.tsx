import { useQueryClient } from "@tanstack/react-query";

import { RoleBindings } from "@/components/common/RoleBindings";

import { applicationsRootQueryKey } from "../api/application-list-filters";
import type { ApplicationMemberRecord } from "../types";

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
  const permanentOwners = members.filter(
    (member) => member.roleKey === "Owner" && !member.expiresAt,
  );

  return (
    <RoleBindings
      addLabel="添加成员"
      applicationId={applicationId}
      bindings={members}
      canManage={canManage}
      defaultRoleKey="Developer"
      emptyDescription="添加成员后，他们才能构建和发布这个应用。"
      getRevokeBlockedReason={(binding) =>
        permanentOwners.length === 1 && permanentOwners[0].id === binding.id
          ? "每个应用至少要有一个长期的负责人。先把别人加成负责人，再收回这个。"
          : undefined
      }
      intro="这里的角色只在这个应用里有效。一个人可以有多个角色，权限合并计算。"
      onChanged={() => queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey })}
    />
  );
}
