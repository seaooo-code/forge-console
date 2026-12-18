import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, RotateCw, Undo2, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import {
  cancelRoleRequest,
  fetchRoleRequests,
  type RoleRequestRecord,
  reviewRoleRequest,
  roleBindingsQueryKey,
  roleRequestsQueryKey,
  roleRequestsRootQueryKey,
  roleScopeLabels,
} from "@/api/roles";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/StateBlock";
import { ErrorMessage, ListHeader } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useRefreshSession } from "@/hooks/use-refresh-session";
import { cn } from "@/lib/utils";

import { RoleRequestDrawer } from "./components/RoleRequestDrawer";
import { roleRequestStatusLabels, roleRequestStatusVariants } from "./constants";

type ReviewTarget = { request: RoleRequestRecord; decision: "approve" | "reject" };

/** 权限申请：「我的申请」看自己提交的申请，「待我审批」处理自己能审批的申请。规则见后端 docs/permissions.md。 */
export function AccessRequestsPage() {
  const queryClient = useQueryClient();
  const refreshSession = useRefreshSession();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RoleRequestRecord | null>(null);
  const [comment, setComment] = useState("");
  const mine = useQuery({
    queryFn: () => fetchRoleRequests("mine"),
    queryKey: roleRequestsQueryKey("mine"),
  });
  const review = useQuery({
    queryFn: () => fetchRoleRequests("review", "pending"),
    queryKey: roleRequestsQueryKey("review", "pending"),
  });

  // 进入页面时刷新会话：申请可能已经通过，新权限要在按钮上体现出来。
  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: roleRequestsRootQueryKey }),
      // 前缀匹配，租户级和各应用的授权列表都会刷新。
      queryClient.invalidateQueries({ queryKey: roleBindingsQueryKey().slice(0, 1) }),
    ]);
  const reviewMutation = useMutation({
    mutationFn: (target: ReviewTarget) =>
      reviewRoleRequest(target.request.id, target.decision, comment.trim()),
    onSuccess: async (request, target) => {
      setReviewTarget(null);
      setComment("");
      setMessage(
        `已${target.decision === "approve" ? "通过" : "驳回"}「${request.requester.name}」的「${request.roleName}」申请。`,
      );
      await invalidate();
    },
  });
  const cancelMutation = useMutation({
    mutationFn: (request: RoleRequestRecord) => cancelRoleRequest(request.id),
    onSuccess: async () => {
      setCancelTarget(null);
      setMessage("申请已撤回。");
      await invalidate();
    },
  });
  const pendingCount = review.data?.length ?? 0;
  const isFetching = mine.isFetching || review.isFetching;

  return (
    <>
      <div className="flex flex-col gap-5">
        <ListHeader
          title="权限申请"
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="刷新申请"
                disabled={isFetching}
                onClick={() => {
                  void mine.refetch();
                  void review.refetch();
                  void refreshSession();
                }}
              >
                <RotateCw className={cn(isFetching && "animate-spin")} />
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setMessage("");
                  setIsDrawerOpen(true);
                }}
              >
                <Plus />
                申请权限
              </Button>
            </>
          }
        />
        <p className="-mt-2 m-0 text-muted-foreground text-sm">
          缺少某个应用或环境的操作权限时在这里申请。通过后立即生效，有期限的授权到期自动失效。
        </p>
        {message ? <Alert variant="success">{message}</Alert> : null}

        <Tabs defaultValue={pendingCount > 0 ? "review" : "mine"}>
          <TabsList>
            <TabsTrigger value="mine">我的申请</TabsTrigger>
            <TabsTrigger value="review">
              待我审批{pendingCount > 0 ? ` · ${pendingCount}` : ""}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="mine" className="mt-5">
            <RequestList
              query={mine}
              emptyTitle="还没有提交过申请"
              emptyDescription="点右上角「申请权限」选择需要的角色。"
              renderActions={(request) =>
                request.status === "pending" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      cancelMutation.reset();
                      setCancelTarget(request);
                    }}
                  >
                    <Undo2 />
                    撤回
                  </Button>
                ) : null
              }
            />
          </TabsContent>
          <TabsContent value="review" className="mt-5">
            <RequestList
              query={review}
              showRequester
              emptyTitle="没有待审批的申请"
              emptyDescription="应用级申请由应用负责人审批，租户级申请由租户管理员审批。"
              renderActions={(request) => (
                <>
                  <Button
                    size="sm"
                    type="button"
                    onClick={() => {
                      reviewMutation.reset();
                      setComment("");
                      setReviewTarget({ decision: "approve", request });
                    }}
                  >
                    <Check />
                    通过
                  </Button>
                  <Button
                    size="sm"
                    variant="danger-outline"
                    type="button"
                    onClick={() => {
                      reviewMutation.reset();
                      setComment("");
                      setReviewTarget({ decision: "reject", request });
                    }}
                  >
                    <X />
                    驳回
                  </Button>
                </>
              )}
            />
          </TabsContent>
        </Tabs>
      </div>

      {isDrawerOpen ? (
        <RoleRequestDrawer
          onClose={() => setIsDrawerOpen(false)}
          onSubmitted={() => {
            setIsDrawerOpen(false);
            setMessage("申请已提交，等待审批。");
          }}
        />
      ) : null}

      <ConfirmDialog
        isOpen={reviewTarget !== null}
        isPending={reviewMutation.isPending}
        isConfirmDisabled={reviewTarget?.decision === "reject" && comment.trim() === ""}
        title={reviewTarget?.decision === "approve" ? "通过申请" : "驳回申请"}
        description={
          reviewTarget
            ? `「${reviewTarget.request.requester.name}」申请${describeTarget(reviewTarget.request)}，期限${describeDuration(reviewTarget.request.durationDays)}。`
            : ""
        }
        confirmLabel={reviewTarget?.decision === "approve" ? "通过" : "驳回"}
        tone={reviewTarget?.decision === "reject" ? "danger" : "default"}
        onCancel={() => setReviewTarget(null)}
        onConfirm={() => {
          if (reviewTarget) {
            reviewMutation.mutate(reviewTarget);
          }
        }}
      >
        <div className="space-y-2">
          {reviewTarget ? (
            <p className="m-0 whitespace-pre-wrap rounded-md bg-surface-2 px-3 py-2 text-sm">
              {reviewTarget.request.reason}
            </p>
          ) : null}
          <Textarea
            aria-label="审批意见"
            rows={2}
            maxLength={500}
            placeholder={
              reviewTarget?.decision === "reject" ? "驳回原因（必填）" : "审批意见（选填）"
            }
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
          {reviewMutation.error ? (
            <Alert variant="danger">{reviewMutation.error.message}</Alert>
          ) : null}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={cancelTarget !== null}
        isPending={cancelMutation.isPending}
        title="撤回申请"
        description={cancelTarget ? `确认撤回${describeTarget(cancelTarget)}的申请？` : ""}
        confirmLabel="撤回"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) {
            cancelMutation.mutate(cancelTarget);
          }
        }}
      >
        {cancelMutation.error ? (
          <Alert variant="danger">{cancelMutation.error.message}</Alert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}

function describeTarget(request: RoleRequestRecord) {
  return request.applicationName
    ? `应用「${request.applicationName}」的「${request.roleName}」角色`
    : `租户级「${request.roleName}」角色`;
}

function describeDuration(days: number) {
  return days > 0 ? ` ${days} 天` : "永久";
}

function formatTime(value: string) {
  return value ? new Date(value).toLocaleString("zh-CN", { hour12: false }) : "";
}

function RequestList({
  emptyDescription,
  emptyTitle,
  query,
  renderActions,
  showRequester = false,
}: {
  emptyDescription: string;
  emptyTitle: string;
  query: {
    data?: RoleRequestRecord[];
    error: Error | null;
    isError: boolean;
    refetch: () => unknown;
  };
  renderActions: (request: RoleRequestRecord) => ReactNode;
  showRequester?: boolean;
}) {
  if (!query.data) {
    return query.isError ? (
      <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
    ) : (
      <div className="h-48 animate-pulse rounded-xl bg-muted" />
    );
  }
  if (query.data.length === 0) {
    return (
      <div className="rounded-xl bg-card p-10 shadow-edge">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-1 rounded-xl bg-card p-1 shadow-edge">
      {query.data.map((request) => (
        <div
          key={request.id}
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg px-4 py-3 hover:bg-surface-2"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {showRequester ? (
                <span className="font-semibold text-foreground text-sm">
                  {request.requester.name}
                </span>
              ) : null}
              <span className="font-medium text-foreground text-sm">{request.roleName}</span>
              <Badge variant={request.roleScope === "tenant" ? "warning" : "info"}>
                {request.applicationName || roleScopeLabels[request.roleScope]}
              </Badge>
              <Badge variant={roleRequestStatusVariants[request.status]}>
                {roleRequestStatusLabels[request.status]}
              </Badge>
            </div>
            <p className="m-0 whitespace-pre-wrap text-muted-foreground text-sm">
              {request.reason}
            </p>
            <p className="m-0 text-faint text-xs">
              期限{describeDuration(request.durationDays)} · 提交于 {formatTime(request.createdAt)}
              {request.reviewer
                ? ` · ${request.reviewer.name} ${roleRequestStatusLabels[request.status]}于 ${formatTime(request.reviewedAt)}`
                : ""}
              {request.reviewComment ? ` · 意见：${request.reviewComment}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">{renderActions(request)}</div>
        </div>
      ))}
    </section>
  );
}
