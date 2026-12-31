import { useQueryClient } from "@tanstack/react-query";
import { GitBranch, PackageCheck, Plus, RefreshCw, Rocket } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { buildsSnapshotQueryKey, createBuild } from "@/api/builds";
import { createBuildRelease } from "@/api/releases";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ConsoleClearableFilterSelect } from "@/components/common/ConsoleControls";
import {
  Canvas,
  DataTable,
  ErrorMessage,
  FilterBar,
  ListHeader,
  PageCrumb,
  SidePanel,
  SummaryStats,
  TablePagination,
} from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { releaseRecordsSnapshotQueryKey } from "@/pages/release-records";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";
import { toBuildReleaseInput } from "@/utils";

import { BuildCreateDialog } from "./components/BuildCreateDialog";
import { BuildDetailPanel } from "./components/BuildDetailPanel";
import { BuildReleaseDialog } from "./components/BuildReleaseDialog";
import { buildBuildsColumnDefs } from "./components/BuildsColumns";
import { buildStatusLabels, buildStatusSummaryItems, buildTriggerFilterOptions } from "./constants";
import { useBuildActions, useBuildFinishedNotice, useBuildsPageData } from "./hooks";
import type { BuildListFilters, BuildRunRecord } from "./types";
import { buildReleaseTargetKey, getBuildReleaseState } from "./utils";

const emptyBuildListFilters: BuildListFilters = {
  applicationId: "",
  environment: "",
  moduleId: "",
  status: "",
  triggerType: "",
};

type Notice = { buildId?: string; releaseId?: string; text: string };

type BuildsPageProps = {
  onOpenBuildAdapter: (adapterId: string) => void;
  onOpenEnvironment: (environmentId: string) => void;
  onOpenRelease: (releaseId: string) => void;
  onOpenStorage: (storageId: string) => void;
  onSelectBuild: (buildId: string | null) => void;
  selectedBuildId?: string;
};

export function BuildsPage({
  onOpenBuildAdapter,
  onOpenEnvironment,
  onOpenRelease,
  onOpenStorage,
  onSelectBuild,
  selectedBuildId,
}: BuildsPageProps) {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const storedApplicationId = useApplicationScopeStore((state) => state.applicationId);
  const setStoredApplicationId = useApplicationScopeStore((state) => state.setApplicationId);
  const initialApplicationId = searchParams.get("applicationId")?.trim() || storedApplicationId;
  const { can, canAnywhere, canRelease } = usePermission();
  const canCreateAnyBuild = canAnywhere("build:create");
  const canCreateBuild = useCallback(
    (build: BuildRunRecord) => can("build:create", build.applicationId),
    [can],
  );
  const canCreateRelease = useCallback(
    (build: BuildRunRecord) => canRelease(build.applicationId, build.environmentProtected),
    [canRelease],
  );
  const [filters, setFilters] = useState<BuildListFilters>({
    ...emptyBuildListFilters,
    applicationId: initialApplicationId,
  });
  const {
    activeFullReleaseByTarget,
    activeGrayPercentageByBuildId,
    applicationSlugByModuleId,
    clampPage,
    environmentOptions,
    error,
    isEnvironmentsFetching,
    isFetching,
    isModulesFetching,
    moduleOptions,
    page,
    pageSize,
    refetch,
    resetPage,
    setPage,
    setPageSize,
    snapshot,
  } = useBuildsPageData(filters);
  const [isCreateBuildDialogOpen, setIsCreateBuildDialogOpen] = useState(false);
  const [buildError, setBuildError] = useState("");
  const [releaseBuild, setReleaseBuild] = useState<BuildRunRecord | null>(null);
  const [releaseError, setReleaseError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  useBuildFinishedNotice(snapshot?.builds, (build) =>
    setNotice({
      buildId: build.id,
      text: `构建 #${build.number}（${build.module}）${buildStatusLabels[build.status]}`,
    }),
  );
  const updateFilters = useCallback(
    (patch: Partial<BuildListFilters>) => {
      setFilters((current) => ({ ...current, ...patch }));
      resetPage();
    },
    [resetPage],
  );
  useEffect(() => {
    const queryApplicationId = searchParams.get("applicationId")?.trim() ?? "";
    const nextApplicationId = queryApplicationId || storedApplicationId;

    setFilters((current) => {
      if (current.applicationId === nextApplicationId) {
        return current;
      }

      return { ...current, applicationId: nextApplicationId, moduleId: "" };
    });
    resetPage();
    setStoredApplicationId(nextApplicationId);
  }, [resetPage, searchParams, setStoredApplicationId, storedApplicationId]);
  useEffect(() => {
    if (snapshot) {
      clampPage(snapshot.pagination.total);
    }
  }, [clampPage, snapshot]);
  const openReleaseDialog = useCallback((build: BuildRunRecord) => {
    setReleaseBuild(build);
    setReleaseError("");
  }, []);
  const closeReleaseDialog = useCallback(() => {
    setReleaseBuild(null);
    setReleaseError("");
  }, []);
  const buildActions = useBuildActions({
    onCanceled: useCallback((build: BuildRunRecord) => {
      setNotice({ buildId: build.id, text: `构建 #${build.number} 已取消` });
    }, []),
    onRetried: useCallback(
      (source: BuildRunRecord, created: { id: string; number: number }) => {
        setNotice({
          buildId: created.id,
          text: `已重试构建 #${source.number}，新构建 #${created.number}`,
        });
        onSelectBuild(created.id);
      },
      [onSelectBuild],
    ),
  });
  const { requestCancel, retry, retryingBuildId } = buildActions;
  const hasPanel = Boolean(selectedBuildId);
  const columnDefs = useMemo(
    () =>
      buildBuildsColumnDefs({
        canCreateBuild,
        canCreateRelease,
        compact: hasPanel,
        getReleaseState: (build) =>
          getBuildReleaseState(
            build,
            activeFullReleaseByTarget.get(
              buildReleaseTargetKey(build.moduleId, build.environment, build.runtimeVersion, ""),
            ),
            activeGrayPercentageByBuildId.get(build.id),
          ),
        onCancel: requestCancel,
        onPublish: openReleaseDialog,
        onRetry: (build) => void retry(build),
        retryingBuildId,
      }),
    [
      activeFullReleaseByTarget,
      activeGrayPercentageByBuildId,
      canCreateBuild,
      canCreateRelease,
      hasPanel,
      openReleaseDialog,
      requestCancel,
      retry,
      retryingBuildId,
    ],
  );
  const summaryItems = buildStatusSummaryItems.map((item) => ({
    id: item.filter,
    label: item.label,
    tone: item.tone,
    value: snapshot?.summary[item.key] ?? "-",
  }));

  return (
    <>
      <Canvas className={cn(hasPanel && "hidden xl:block")}>
        <PageCrumb scoped title="构建" />
        <div className="flex flex-col gap-5">
          <ListHeader
            title="构建"
            summary={
              <SummaryStats
                activeId={filters.status}
                items={summaryItems}
                onSelect={(status) =>
                  updateFilters({ status: status as BuildListFilters["status"] })
                }
              />
            }
            actions={
              <>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="刷新构建列表"
                  disabled={isFetching}
                  onClick={() => {
                    void refetch();
                  }}
                >
                  <RefreshCw className={cn(isFetching && "animate-spin")} />
                </Button>
                <Button
                  type="button"
                  disabled={!canCreateAnyBuild}
                  onClick={() => {
                    setBuildError("");
                    setIsCreateBuildDialogOpen(true);
                  }}
                >
                  <Plus />
                  新建构建
                </Button>
              </>
            }
          />

          <FilterBar
            primary={
              <>
                <ConsoleClearableFilterSelect
                  icon={PackageCheck}
                  label="模块"
                  value={filters.moduleId}
                  options={moduleOptions}
                  clearLabel="清空模块筛选"
                  onClear={() => updateFilters({ moduleId: "" })}
                  onValueChange={(moduleId) => updateFilters({ moduleId })}
                />
                <ConsoleClearableFilterSelect
                  icon={Rocket}
                  label="环境"
                  value={filters.environment}
                  options={environmentOptions}
                  clearLabel="清空环境筛选"
                  onClear={() => updateFilters({ environment: "" })}
                  onValueChange={(environment) => updateFilters({ environment })}
                />
                <ConsoleClearableFilterSelect
                  icon={GitBranch}
                  label="来源"
                  value={filters.triggerType}
                  options={buildTriggerFilterOptions}
                  clearLabel="清空来源筛选"
                  onClear={() => updateFilters({ triggerType: "" })}
                  onValueChange={(triggerType) =>
                    updateFilters({ triggerType: triggerType as BuildListFilters["triggerType"] })
                  }
                />
              </>
            }
          />

          {notice ? (
            <Alert variant="success">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {notice.text}
                {notice.buildId ? (
                  <Button
                    className="h-auto p-0 text-success"
                    onClick={() => onSelectBuild(notice.buildId ?? null)}
                    type="button"
                    variant="link"
                  >
                    查看构建
                  </Button>
                ) : null}
                {notice.releaseId ? (
                  <Button
                    className="h-auto p-0 text-success"
                    onClick={() => onOpenRelease(notice.releaseId ?? "")}
                    type="button"
                    variant="link"
                  >
                    查看发布
                  </Button>
                ) : null}
              </span>
            </Alert>
          ) : null}

          {buildActions.actionError ? (
            <Alert variant="danger">{buildActions.actionError}</Alert>
          ) : null}

          {error && !snapshot ? (
            <ErrorMessage error={error} onRetry={() => void refetch()} />
          ) : !snapshot ? (
            <div className="h-96 animate-pulse rounded-xl bg-muted" />
          ) : (
            <div className="overflow-hidden rounded-xl bg-card shadow-edge">
              <DataTable
                className="rounded-none shadow-none"
                rows={snapshot.builds}
                columnDefs={columnDefs}
                getRowId={({ data }) => data.id}
                rowActionSelector="[data-build-row-action]"
                selectedRowId={selectedBuildId}
                onRowClicked={(event) => {
                  if (event.data) {
                    onSelectBuild(event.data.id);
                  }
                }}
              />
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={snapshot.pagination.total}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </div>
      </Canvas>

      {selectedBuildId ? (
        <SidePanel label="构建详情">
          <BuildDetailPanel
            buildId={selectedBuildId}
            canCreateBuild={canCreateBuild}
            canCreateRelease={canCreateRelease}
            getActiveFullRelease={(build) =>
              activeFullReleaseByTarget.get(
                buildReleaseTargetKey(build.moduleId, build.environment, build.runtimeVersion, ""),
              )
            }
            onCancel={requestCancel}
            onClose={() => onSelectBuild(null)}
            onOpenBuild={onSelectBuild}
            onOpenBuildAdapter={onOpenBuildAdapter}
            onOpenEnvironment={onOpenEnvironment}
            onOpenStorage={onOpenStorage}
            onRelease={openReleaseDialog}
            onRetry={(build) => void retry(build)}
            retryingBuildId={retryingBuildId}
          />
        </SidePanel>
      ) : null}

      <ConfirmDialog
        confirmLabel="取消构建"
        cancelLabel="不取消"
        description={
          buildActions.cancelTarget?.status === "running"
            ? "构建会在约 10 秒内停止，GitLab CI 构建会同时取消 pipeline。取消后可以重试。"
            : "构建还没开始执行，取消后不会再执行。取消后可以重试。"
        }
        isOpen={Boolean(buildActions.cancelTarget)}
        isPending={buildActions.isCanceling}
        onCancel={buildActions.closeCancel}
        onConfirm={() => void buildActions.confirmCancel()}
        title={`取消构建 #${buildActions.cancelTarget?.number ?? ""}`}
        tone="danger"
      />
      <BuildCreateDialog
        environmentOptions={environmentOptions}
        isEnvironmentsFetching={isEnvironmentsFetching}
        isModulesFetching={isModulesFetching}
        isOpen={isCreateBuildDialogOpen}
        moduleOptions={moduleOptions}
        submitError={buildError}
        onClose={() => {
          setIsCreateBuildDialogOpen(false);
          setBuildError("");
        }}
        onSubmit={async (form) => {
          setBuildError("");
          setNotice(null);

          try {
            const build = await createBuild({
              branch: form.branch,
              environment: form.environment,
              moduleId: form.moduleId,
            });
            setNotice({ buildId: build.id, text: `构建 #${build.number} 已提交` });
            setIsCreateBuildDialogOpen(false);
            onSelectBuild(build.id);
            await queryClient.invalidateQueries({ queryKey: buildsSnapshotQueryKey() });
          } catch (createError) {
            setBuildError(
              createError instanceof Error ? createError.message : "提交构建失败，请稍后重试",
            );
          }
        }}
      />
      <BuildReleaseDialog
        applicationSlug={
          releaseBuild ? (applicationSlugByModuleId.get(releaseBuild.moduleId) ?? "") : ""
        }
        getActiveFullRelease={(channel) =>
          releaseBuild
            ? activeFullReleaseByTarget.get(
                buildReleaseTargetKey(
                  releaseBuild.moduleId,
                  releaseBuild.environment,
                  releaseBuild.runtimeVersion,
                  channel,
                ),
              )
            : undefined
        }
        build={releaseBuild}
        isOpen={Boolean(releaseBuild)}
        submitError={releaseError}
        onClose={closeReleaseDialog}
        onSubmit={async (form) => {
          if (!releaseBuild) {
            return;
          }

          setReleaseError("");
          setNotice(null);

          try {
            const created = await createBuildRelease(toBuildReleaseInput(releaseBuild.id, form));
            setNotice({
              releaseId: created.id,
              text: `构建 #${releaseBuild.number} 的发布已生效：${created.createdAt}`,
            });
            closeReleaseDialog();
            await queryClient.invalidateQueries({ queryKey: buildsSnapshotQueryKey() });
            await queryClient.invalidateQueries({ queryKey: releaseRecordsSnapshotQueryKey });
          } catch (publishError) {
            setReleaseError(
              publishError instanceof Error ? publishError.message : "发布失败，请稍后重试",
            );
          }
        }}
      />
    </>
  );
}
