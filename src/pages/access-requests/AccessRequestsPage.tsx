import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import {
  cancelRoleRequest,
  fetchRoleRequests,
  type RoleRequestRecord,
  reviewRoleRequest,
  roleBindingsRootQueryKey,
  roleRequestsQueryKey,
  roleRequestsRootQueryKey,
} from "@/api/roles";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import {
  EntityCard,
  EntityList,
  FilterPills,
  PageEmptyState,
  PageFrame,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useRefreshSession } from "@/hooks/use-refresh-session";
import { showToast } from "@/store/use-toast-store";
import { relativeTime } from "@/utils";

import { RejectRequestDialog } from "./components/RejectRequestDialog";
import { RoleRequestDialog } from "./components/RoleRequestDialog";
import { roleRequestStatus } from "./constants";

type View = "mine" | "review";

/** 权限申请：处理等我审批的，查看和提交自己的。规则见后端 docs/permissions.md。 */
export function AccessRequestsPage() {
  const queryClient = useQueryClient();
  const refreshSession = useRefreshSession();
  const mine = useQuery({
    queryFn: () => fetchRoleRequests("mine"),
    queryKey: roleRequestsQueryKey("mine"),
  });
  const review = useQuery({
    queryFn: () => fetchRoleRequests("review", "pending"),
    queryKey: roleRequestsQueryKey("review", "pending"),
  });
  const [selectedView, setSelectedView] = useState<View | null>(null);
  // 没有选过时，有等我审批的就先看它。
  const view = selectedView ?? (review.data?.length ? "review" : "mine");
  const query = view === "review" ? review : mine;
  const [dialog, setDialog] = useState<
    | { kind: "create" }
    | { kind: "approve" | "cancel" | "reject"; request: RoleRequestRecord }
    | null
  >(null);
  const open = (kind: "approve" | "cancel" | "reject", request: RoleRequestRecord) => {
    // 处理完最后一条后仍留在当前这一栏。
    setSelectedView(view);
    setDialog({ kind, request });
  };

  // 进入页面时刷新会话：申请可能已经通过，新权限要在按钮上体现出来。
  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const finish = async (message: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: roleRequestsRootQueryKey }),
      queryClient.invalidateQueries({ queryKey: roleBindingsRootQueryKey }),
    ]);
    setDialog(null);
    showToast(message);
  };

  return (
    <>
      <PageFrame
        actions={
          <Button onClick={() => setDialog({ kind: "create" })} size="lg" type="button">
            <Plus />
            申请权限
          </Button>
        }
        filters={
          <FilterPills<View>
            items={[
              { count: review.data?.length, id: "review", label: "等我审批" },
              { count: mine.data?.length, id: "mine", label: "我的申请" },
            ]}
            onChange={setSelectedView}
            value={view}
          />
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="没有权限时在这里申请，通过后马上生效"
        title="权限申请"
      >
        <EntityList
          empty={
            view === "review" ? (
              <PageEmptyState
                description="应用里的角色由应用负责人审批，对所有应用生效的角色由管理员审批。"
                icon={KeyRound}
                title="没有等你审批的申请"
              />
            ) : (
              <PageEmptyState
                description="需要构建、发布或管理的权限时，在这里申请。"
                icon={KeyRound}
                title="你还没有申请过"
              />
            )
          }
          errorTitle="申请加载失败"
          items={query.data}
          query={query}
        >
          {(request) => (
            <EntityCard
              actions={
                view === "review" ? (
                  <>
                    <Button onClick={() => open("reject", request)} type="button" variant="outline">
                      不通过
                    </Button>
                    <Button onClick={() => open("approve", request)} type="button">
                      通过
                    </Button>
                  </>
                ) : request.status === "pending" ? (
                  <Button onClick={() => open("cancel", request)} type="button" variant="outline">
                    撤回
                  </Button>
                ) : null
              }
              icon={KeyRound}
              key={request.id}
              meta={[
                { label: "理由", value: request.reason },
                Boolean(request.reviewer) && {
                  label: "审批人",
                  value: `${request.reviewer?.name}，${relativeTime(request.reviewedAt)}`,
                },
                Boolean(request.reviewComment) && {
                  label: "审批意见",
                  value: request.reviewComment,
                },
              ]}
              status={
                <StatusChip className="bg-background" kind={roleRequestStatus[request.status].kind}>
                  {roleRequestStatus[request.status].label}
                </StatusChip>
              }
              sub={[
                request.applicationName || "对所有应用生效",
                describeDuration(request),
                `${relativeTime(request.createdAt)}提交`,
              ].join("，")}
              title={
                view === "review"
                  ? `${request.requester.name} 申请「${request.roleName}」`
                  : request.roleName
              }
            />
          )}
        </EntityList>
      </PageFrame>

      {dialog?.kind === "create" ? (
        <RoleRequestDialog
          onClose={() => setDialog(null)}
          onSubmitted={() => {
            setSelectedView("mine");
            setDialog(null);
            showToast("申请已提交，等待审批");
          }}
        />
      ) : null}
      {dialog?.kind === "approve" ? (
        <DeleteDialog
          confirmLabel="通过"
          description={`${dialog.request.requester.name} 会马上得到${dialog.request.applicationName ? `${dialog.request.applicationName} 的` : ""}「${dialog.request.roleName}」，${dialog.request.durationDays ? `${dialog.request.durationDays} 天后自动收回` : "长期有效"}。`}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await reviewRoleRequest(dialog.request.id, "approve", "");
            await finish("已通过，权限马上生效");
          }}
          title={`通过 ${dialog.request.requester.name} 的申请？`}
          tone="default"
        />
      ) : null}
      {dialog?.kind === "reject" ? (
        <RejectRequestDialog
          description={`${dialog.request.requester.name} 申请${dialog.request.applicationName ? `${dialog.request.applicationName} 的` : ""}「${dialog.request.roleName}」`}
          onClose={() => setDialog(null)}
          onRejected={() => finish("已回复，没有通过")}
          request={dialog.request}
        />
      ) : null}
      {dialog?.kind === "cancel" ? (
        <DeleteDialog
          confirmLabel="撤回"
          description="撤回后审批人就看不到了，需要时可以重新申请。"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await cancelRoleRequest(dialog.request.id);
            await finish("申请已撤回");
          }}
          title="撤回这个申请？"
          tone="default"
        />
      ) : null}
    </>
  );
}

const describeDuration = (request: RoleRequestRecord) =>
  request.durationDays ? `${request.durationDays} 天` : "长期有效";
