import { skipToken, useQuery } from "@tanstack/react-query";
import { Copy, Link2, LogOut, Pencil, Plus, Power, UserCheck, UserPlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import { createBuild } from "@/api/builds";
import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/api/modules";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { KeyValues, PageErrorState, PageFrame, SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { EnvironmentName } from "@/pages/environments";
import { fetchAllReleaseRecordsSnapshot, releaseRecordsAllQueryKey } from "@/pages/release-records";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import {
  addTestPlanMembers,
  closeTestPlan,
  deleteTestPlanItem,
  extendTestPlan,
  fetchMyTestAccounts,
  fetchTestPlanDetail,
  joinTestPlan,
  leaveTestPlan,
  removeTestPlanMember,
  setTestPlanItem,
  type TestPlanItemRecord,
  testAccountsQueryKey,
  testPlanDetailQueryKey,
  updateTestPlan,
} from "./api";
import { TestAccountDialog } from "./components/TestAccountDialog";
import { TestPlanConflictDialog } from "./components/TestPlanConflictDialog";
import { TestPlanCreateDialog } from "./components/TestPlanCreateDialog";
import { TestPlanItemDialog } from "./components/TestPlanItemDialog";
import { TestPlanItemRow } from "./components/TestPlanItemRow";
import { TestPlanMemberDialog } from "./components/TestPlanMemberDialog";
import { TestPlanSettingsDialog } from "./components/TestPlanSettingsDialog";
import { TestPlanStatusBadge } from "./components/TestPlanStatusBadge";
import { describeTestPlanExpiry } from "./components/TestPlansColumns";
import { pendingBuildRefetchMs } from "./constants";
import { useTestPlanAction } from "./hooks";
import { describeTestPlanEvent, expiresAtAfterDays } from "./utils";

const parent = { href: "/test-plans", label: "提测单" };
/** 操作记录默认显示的条数。 */
const visibleEventCount = 8;

type DialogState =
  | { kind: "item"; item: TestPlanItemRecord | null }
  | { kind: "account" | "close" | "copy" | "member" | "settings" }
  | null;

export function TestPlanDetailPage({ id }: { id: string }) {
  const navigate = useNavigate();
  const { can } = usePermission();
  const { data, error, refetch } = useQuery({
    queryFn: () => fetchTestPlanDetail(id),
    queryKey: testPlanDetailQueryKey(id),
    refetchInterval: (query) =>
      query.state.data?.testPlan.status === "open" &&
      query.state.data.items.some((item) => !item.buildRecordId)
        ? pendingBuildRefetchMs
        : false,
  });
  const [buildingModuleId, setBuildingModuleId] = useState("");
  // 本次打开页面后已经为哪些模块发起过构建（模块 ID → 构建 ID），避免重复点击排多次构建。
  const [launchedBuilds, setLaunchedBuilds] = useState<Record<string, string>>({});
  const [pageError, setPageError] = useState("");
  const [showsAllEvents, setShowsAllEvents] = useState(false);
  const { data: myAccounts = [] } = useQuery({
    queryFn: data ? fetchMyTestAccounts : skipToken,
    queryKey: testAccountsQueryKey,
  });
  const action = useTestPlanAction(id);
  const [dialog, setDialog] = useState<DialogState>(null);
  const openDialog = (next: DialogState) => {
    action.clearError();
    setDialog(next);
  };
  const closeDialog = () => openDialog(null);

  const applicationId = data?.testPlan.applicationId ?? "";
  const { data: moduleSnapshot } = useQuery({
    queryFn: applicationId ? () => fetchAllModulesSnapshot({ applicationId }) : skipToken,
    queryKey: modulesAllQueryKey({ applicationId }),
  });
  const moduleNames = useMemo(
    () => ({
      ...Object.fromEntries(
        moduleSnapshot?.modules.map((module) => [module.id, module.name]) ?? [],
      ),
      ...Object.fromEntries(data?.items.map((item) => [item.moduleId, item.moduleName]) ?? []),
    }),
    [data?.items, moduleSnapshot],
  );
  // 提测环境生效中的发布，用来展示每个模块和线上全量（默认渠道）相差的提交。
  const activeReleaseFilters = {
    applicationId,
    environment: data?.testPlan.environment ?? "",
    status: "active" as const,
  };
  const { data: activeReleases } = useQuery({
    queryFn: data ? () => fetchAllReleaseRecordsSnapshot(activeReleaseFilters) : skipToken,
    queryKey: releaseRecordsAllQueryKey(activeReleaseFilters),
  });
  const onlineFull = (item: TestPlanItemRecord) => {
    const record = activeReleases?.records.find(
      (release) =>
        release.releaseType === "full" &&
        release.channel === "" &&
        release.moduleId === item.moduleId &&
        release.runtimeVersion === item.runtimeVersion,
    );
    return record
      ? {
          branch: record.buildBranch,
          buildId: record.buildRecordId,
          buildNumber: record.buildNumber,
          commit: record.commit,
        }
      : undefined;
  };

  if (!data) {
    return (
      <PageFrame parent={parent} scoped title="提测单详情">
        {error ? (
          <PageErrorState
            message={error.message}
            onRetry={() => void refetch()}
            title="提测单加载失败"
          />
        ) : (
          <div className="h-110 animate-pulse rounded-[22px] bg-card" />
        )}
      </PageFrame>
    );
  }

  const { events, items, members, testPlan: plan } = data;
  const isOpen = plan.status === "open";
  const memberIds = new Set(members.map((member) => member.userId));
  const myAccountsHere = myAccounts.filter((account) => account.environment === plan.environment);
  const myJoinedAccounts = myAccountsHere.filter((account) => memberIds.has(account.userId));
  const canBuild = can("build:create", plan.applicationId);
  const joinLink = `${window.location.origin}/test-plans/${encodeURIComponent(plan.id)}`;

  const copyJoinLink = async () => {
    try {
      await navigator.clipboard.writeText(joinLink);
      showToast("加入链接已复制");
    } catch {
      setPageError(`浏览器不让复制，请手动复制：${joinLink}`);
    }
  };
  const join = (userIds: string[]) =>
    action.run(
      (resolveConflicts) => joinTestPlan(id, { resolveConflicts, userIds }),
      () => showToast("已加入，重新打开 App 就能拿到这些构建"),
    );
  const buildNow = async (item: TestPlanItemRecord) => {
    setPageError("");
    setBuildingModuleId(item.moduleId);
    try {
      const created = await createBuild({
        branch: item.branch,
        environment: plan.environment,
        moduleId: item.moduleId,
      });
      setLaunchedBuilds((current) => ({ ...current, [item.moduleId]: created.id }));
      showToast(`已开始构建 ${item.moduleName}`, {
        href: `/builds/${encodeURIComponent(created.id)}`,
        label: "查看",
      });
    } catch (cause) {
      setPageError(cause instanceof Error ? cause.message : "没有提交成功，请重试");
    } finally {
      setBuildingModuleId("");
    }
  };
  // 弹窗里的错误只在对应弹窗打开时显示，避免和页面顶部的错误重复。
  const visibleError = dialog ? "" : action.error || pageError;

  return (
    <PageFrame
      actions={
        isOpen ? (
          <>
            <Button onClick={() => void copyJoinLink()} size="lg" type="button" variant="outline">
              <Link2 />
              复制加入链接
            </Button>
            <Button
              onClick={() => openDialog({ kind: "settings" })}
              size="lg"
              type="button"
              variant="outline"
            >
              <Pencil />
              编辑
            </Button>
            <Button
              onClick={() => openDialog({ kind: "close" })}
              size="lg"
              type="button"
              variant="outline"
            >
              <Power />
              关闭提测单
            </Button>
          </>
        ) : undefined
      }
      parent={parent}
      scoped
      summary={`${plan.environmentName || plan.environment}环境，${plan.createdBy} 创建，${describeTestPlanExpiry(plan)}`}
      title={plan.name}
    >
      <div className="mb-3 grid gap-2 empty:hidden">
        {isOpen ? null : (
          <Alert
            action={
              <Button
                className="bg-background"
                onClick={() => openDialog({ kind: "copy" })}
                type="button"
                variant="outline"
              >
                <Copy />
                照它新建一张
              </Button>
            }
            variant="warning"
          >
            这张提测单{plan.status === "closed" ? "已经关闭" : "已经过期"}
            ，不再生效，也不能修改。需要继续测试，请新建一张。
          </Alert>
        )}
        {isOpen && data.commonDependencyWarning ? (
          <Alert variant="warning">
            这张单里同时有 common 和依赖它的模块。功能模块打包时用的是线上的
            common，不是单里这个版本，测试前请确认两边兼容。
          </Alert>
        ) : null}
        {action.notice ? (
          <Alert
            action={
              <Button onClick={action.clearNotice} size="sm" type="button" variant="ghost">
                知道了
              </Button>
            }
            variant="info"
          >
            {action.notice}
          </Alert>
        ) : null}
        {visibleError ? <Alert variant="danger">{visibleError}</Alert> : null}
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_304px] xl:gap-4">
        <div className="grid min-w-0 gap-3">
          <SectionCard
            actions={
              isOpen ? (
                <Button
                  onClick={() => openDialog({ item: null, kind: "item" })}
                  type="button"
                  variant="outline"
                >
                  <Plus />
                  添加模块
                </Button>
              ) : null
            }
            title="要测的模块"
          >
            {items.length === 0 ? (
              <p className="m-0 text-muted-foreground text-sm">
                还没有模块。加上要测的模块和分支，名单里的人才会拿到新版本。
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-5 p-0">
                {items.map((item) => (
                  <TestPlanItemRow
                    key={item.moduleId}
                    canBuild={canBuild}
                    description={
                      moduleSnapshot?.modules.find((module) => module.id === item.moduleId)
                        ?.description ?? ""
                    }
                    isBuilding={buildingModuleId === item.moduleId}
                    isEditable={isOpen}
                    isPending={action.isPending}
                    item={item}
                    launchedBuildId={launchedBuilds[item.moduleId]}
                    onBuild={() => void buildNow(item)}
                    onEdit={() => openDialog({ item, kind: "item" })}
                    online={onlineFull(item)}
                    onRemove={() =>
                      void action.run(
                        () => deleteTestPlanItem(id, item.moduleId),
                        () => showToast(`已移除 ${item.moduleName}`),
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            actions={
              isOpen ? (
                <>
                  {myJoinedAccounts.length > 0 ? (
                    <Button
                      disabled={action.isPending}
                      onClick={() =>
                        void action.run(
                          () =>
                            leaveTestPlan(id, {
                              userIds: myJoinedAccounts.map((account) => account.userId),
                            }),
                          () => showToast("已退出，你的账号会换回正常版本"),
                        )
                      }
                      type="button"
                      variant="outline"
                    >
                      <LogOut />
                      我不测了
                    </Button>
                  ) : (
                    <Button
                      disabled={action.isPending}
                      onClick={() =>
                        myAccountsHere.length === 0
                          ? openDialog({ kind: "account" })
                          : void join(myAccountsHere.map((account) => account.userId))
                      }
                      type="button"
                      variant="outline"
                    >
                      <UserCheck />
                      加入我的账号
                    </Button>
                  )}
                  <Button
                    onClick={() => openDialog({ kind: "member" })}
                    type="button"
                    variant="outline"
                  >
                    <UserPlus />
                    添加账号
                  </Button>
                </>
              ) : null
            }
            title={`测试账号 ${members.length}`}
          >
            {members.length === 0 ? (
              <p className="m-0 text-muted-foreground text-sm">还没有账号。</p>
            ) : (
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="inline-flex h-9 max-w-full items-center rounded-full bg-background px-3.5 text-sm max-lg:h-11"
                  >
                    <span className="truncate font-medium tabular-nums">{member.userId}</span>
                    {member.note ? (
                      <span className="ml-1.5 truncate text-muted-foreground">{member.note}</span>
                    ) : null}
                    {isOpen ? (
                      <Button
                        aria-label={`移出 ${member.userId}`}
                        className="-mr-3 size-9 p-0 max-lg:size-11"
                        disabled={action.isPending}
                        onClick={() =>
                          void action.run(
                            () => removeTestPlanMember(id, member.userId),
                            () => showToast(`${member.userId} 已移出`),
                          )
                        }
                        type="button"
                        variant="ghost"
                      >
                        <X />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <aside className="grid min-w-0 gap-3">
          <SectionCard>
            <KeyValues
              items={[
                {
                  label: "状态",
                  value: <TestPlanStatusBadge className="bg-background" status={plan.status} />,
                },
                {
                  label: "环境",
                  value: (
                    <EnvironmentName
                      environmentId={plan.environment}
                      fallback={plan.environmentName || plan.environment}
                    />
                  ),
                },
                { label: "到期", value: formatTime(plan.expiresAt) },
                { label: "创建人", value: plan.createdBy },
                {
                  label: "需求链接",
                  value: plan.link ? (
                    <a
                      className="underline decoration-foreground/30 underline-offset-4 hover:decoration-current"
                      href={plan.link}
                      rel="noreferrer"
                      target="_blank"
                    >
                      打开需求
                    </a>
                  ) : (
                    "没有填"
                  ),
                },
              ]}
            />
          </SectionCard>
          <SectionCard title="操作记录">
            <ol className="m-0 grid list-none gap-4 p-0">
              {events.slice(0, showsAllEvents ? undefined : visibleEventCount).map((event) => (
                <li key={event.id} className="text-sm">
                  <span className="block font-medium [overflow-wrap:anywhere]">
                    {describeTestPlanEvent(event, moduleNames)}
                  </span>
                  <span className="block text-muted-foreground">
                    {event.actor || "系统"}，{formatTime(event.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
            {events.length > visibleEventCount && !showsAllEvents ? (
              <Button
                className="mt-3 w-full"
                onClick={() => setShowsAllEvents(true)}
                type="button"
                variant="outline"
              >
                显示全部 {events.length} 条
              </Button>
            ) : null}
          </SectionCard>
        </aside>
      </div>

      {dialog?.kind === "item" ? (
        <TestPlanItemDialog
          applicationId={plan.applicationId}
          environment={plan.environment}
          error={action.error}
          errorPlan={action.errorPlan}
          isPending={action.isPending}
          item={dialog.item}
          onClose={closeDialog}
          onSubmit={(form) =>
            void action.run(
              (resolveConflicts) =>
                setTestPlanItem(id, form.moduleId, {
                  branch: form.branch.trim(),
                  buildRecordId: form.mode === "pinned" ? form.buildRecordId : "",
                  mode: form.mode,
                  resolveConflicts,
                }),
              () => {
                closeDialog();
                showToast("已保存");
              },
            )
          }
          usedModuleIds={items.map((item) => item.moduleId)}
        />
      ) : null}
      {dialog?.kind === "member" ? (
        <TestPlanMemberDialog
          error={action.error}
          isPending={action.isPending}
          onClose={closeDialog}
          onSubmit={(drafts) =>
            void action.run(
              (resolveConflicts) => addTestPlanMembers(id, { members: drafts, resolveConflicts }),
              () => {
                closeDialog();
                showToast(`已加入 ${drafts.length} 个账号`);
              },
            )
          }
        />
      ) : null}
      {dialog?.kind === "settings" ? (
        <TestPlanSettingsDialog
          error={action.error}
          isPending={action.isPending}
          onClose={closeDialog}
          onSubmit={(form) =>
            void action.run(
              async () => {
                const detail = await updateTestPlan(id, {
                  link: form.link.trim(),
                  name: form.name.trim(),
                });
                return form.ttlDays ? extendTestPlan(id, expiresAtAfterDays(form.ttlDays)) : detail;
              },
              () => {
                closeDialog();
                showToast("已保存");
              },
            )
          }
          plan={plan}
        />
      ) : null}
      {dialog?.kind === "account" ? (
        <TestAccountDialog
          environment={plan.environment}
          onClose={closeDialog}
          onSaved={(account) => {
            closeDialog();
            void join([account.userId]);
          }}
          submitLabel="保存并加入"
        />
      ) : null}
      {dialog?.kind === "copy" ? (
        <TestPlanCreateDialog
          applicationId={plan.applicationId}
          onClose={closeDialog}
          onCreated={(createdId) => {
            closeDialog();
            showToast("提测单已创建");
            navigate(`/test-plans/${encodeURIComponent(createdId)}`);
          }}
          source={data}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel="关闭提测单"
        description={`名单里的 ${members.length} 个人会马上换回正常版本。关闭后不能再打开，需要时可以照它新建一张。`}
        isOpen={dialog?.kind === "close"}
        isPending={action.isPending}
        onCancel={closeDialog}
        onConfirm={() =>
          void action.run(
            () => closeTestPlan(id),
            () => {
              closeDialog();
              showToast("提测单已关闭");
            },
          )
        }
        title="关闭这张提测单？"
        tone="danger"
      >
        {action.error ? <Alert variant="danger">{action.error}</Alert> : null}
      </ConfirmDialog>
      <TestPlanConflictDialog
        conflicts={action.pendingConflict?.conflicts ?? null}
        isPending={action.isPending}
        moduleNames={moduleNames}
        onCancel={action.cancelConflict}
        onConfirm={() => void action.confirmConflict()}
      />
    </PageFrame>
  );
}
