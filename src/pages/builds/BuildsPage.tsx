import { useQueryClient } from "@tanstack/react-query";
import { Package, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import { buildsRootQueryKey, createBuild } from "@/api/builds";
import { FilterSelect } from "@/components/common/FilterSelect";
import {
  DataTable,
  FilterPills,
  PageEmptyState,
  PageErrorState,
  PageFrame,
  RecordRow,
  RecordTile,
  TablePagination,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useApplicationScope } from "@/hooks/use-application-scope";
import { useListParams } from "@/hooks/use-list-params";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";
import { usePermission } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/use-toast-store";
import { relativeTime } from "@/utils";

import { BuildCreateDialog } from "./components/BuildCreateDialog";
import { BuildOperationDialogs } from "./components/BuildOperationDialogs";
import { buildBuildsColumnDefs, buildTileTone } from "./components/BuildsColumns";
import { buildStatusFilters, buildStatusLabels, buildTriggerFilterOptions } from "./constants";
import {
  useBuildFinishedNotice,
  useBuildOperations,
  useBuildReleaseStates,
  useBuildsPageData,
} from "./hooks";
import type { BuildListFilters } from "./types";
import { describeReleaseState } from "./utils";

export function BuildsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const canCreateBuild = usePermission().canAnywhere("build:create");
  const applicationId = useApplicationScope();
  const {
    filters: listFilters,
    page,
    pageSize,
    setFilters,
    setPage,
    setPageSize,
  } = useListParams({ environment: "", moduleId: "", status: "", triggerType: "" });
  const filters = { ...listFilters, applicationId } as BuildListFilters;
  const {
    environmentOptions,
    error,
    isEnvironmentsFetching,
    isModulesFetching,
    moduleOptions,
    refetch,
    snapshot,
  } = useBuildsPageData(filters, page, pageSize);
  const { getActiveFull, getReleaseState } = useBuildReleaseStates(applicationId);
  const operations = useBuildOperations();
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  useBuildFinishedNotice(snapshot?.builds, (build) =>
    showToast(`${build.module} 构建 ${build.number} ${buildStatusLabels[build.status]}`, {
      href: `/builds/${encodeURIComponent(build.id)}`,
      label: "查看",
    }),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: operations 每次渲染都是新对象，只看会影响显示的几项
  const columnDefs = useMemo(
    () => buildBuildsColumnDefs({ getReleaseState, operations, showApplication: !applicationId }),
    [
      applicationId,
      getReleaseState,
      operations.canBuild,
      operations.canPublish,
      operations.retryingBuildId,
    ],
  );

  const counts = snapshot?.summary;
  const live = (counts?.running ?? 0) + (counts?.queued ?? 0);
  const summary = counts
    ? [counts.failed ? `${counts.failed} 个构建失败` : "", live ? `${live} 个正在构建或排队` : ""]
        .filter(Boolean)
        .join("，") || "没有失败的构建"
    : "正在加载";
  const isFiltered = Object.values(listFilters).some(Boolean);
  const builds = snapshot?.builds ?? [];
  const createButton = canCreateBuild ? (
    <Button onClick={() => setIsCreating(true)} size="lg" type="button">
      <Plus />
      新建构建
    </Button>
  ) : null;

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !snapshot) {
    content = (
      <PageErrorState message={error.message} onRetry={() => void refetch()} title="构建加载失败" />
    );
  } else if (snapshot?.pagination.total === 0) {
    content = isFiltered ? (
      <PageEmptyState
        action={
          <Button
            onClick={() =>
              setFilters({ environment: "", moduleId: "", status: "", triggerType: "" })
            }
            type="button"
            variant="outline"
          >
            清除筛选
          </Button>
        }
        description="换个条件，或者清除全部筛选。"
        icon={Search}
        title="没有符合条件的构建"
      />
    ) : (
      <PageEmptyState
        description="选好模块、分支和环境，就能开始第一次构建。"
        icon={Package}
        title="还没有构建"
      />
    );
  } else if (snapshot) {
    content = (
      <>
        {isPhone ? (
          <ul className="m-0 list-none p-0">
            {builds.map((build) => {
              const state = getReleaseState(build);
              const canPublish = operations.canPublish(build) && state.kind === "release";
              return (
                <RecordRow
                  key={build.id}
                  leading={
                    <RecordTile tone={buildTileTone(build, state)}>{build.number}</RecordTile>
                  }
                  sub={`${build.module}，${build.version}，${relativeTime(build.createdAtRaw)}`}
                  title={build.commit.title || build.branch}
                  to={`/builds/${encodeURIComponent(build.id)}`}
                  trailing={
                    canPublish ? (
                      <Button onClick={() => operations.requestRelease(build)} type="button">
                        发布
                      </Button>
                    ) : (
                      <span
                        className={cn(
                          "shrink-0 font-medium text-sm",
                          build.status === "failed" && "text-destructive",
                        )}
                      >
                        {build.status === "success"
                          ? describeReleaseState(build, state)
                          : buildStatusLabels[build.status]}
                      </span>
                    )
                  }
                />
              );
            })}
          </ul>
        ) : (
          <DataTable
            columnDefs={columnDefs}
            getRowId={({ data }) => data.id}
            onRowClicked={({ data }) => data && navigate(`/builds/${encodeURIComponent(data.id)}`)}
            rowActionSelector="[data-build-row-action], a"
            rows={builds}
          />
        )}
        <TablePagination
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          page={page}
          pageSize={pageSize}
          total={snapshot.pagination.total}
        />
      </>
    );
  }

  return (
    <>
      <PageFrame
        actions={createButton}
        filters={
          <FilterPills
            items={buildStatusFilters
              // 平时没有排队和取消的构建，数量为 0 时不占位置。
              .filter(
                (item) =>
                  !["pending", "canceled"].includes(item.id) ||
                  item.id === filters.status ||
                  Boolean(counts?.[item.key]),
              )
              .map((item) => ({ count: counts?.[item.key], id: item.id, label: item.label }))}
            onChange={(status) => setFilters({ status })}
            value={filters.status}
          />
        }
        scoped
        summary={summary}
        title="构建"
        toolbar={
          <>
            <FilterSelect
              allLabel="全部模块"
              onChange={(moduleId) => setFilters({ moduleId })}
              options={moduleOptions}
              value={filters.moduleId}
            />
            <FilterSelect
              allLabel="全部环境"
              onChange={(environment) => setFilters({ environment })}
              options={environmentOptions}
              value={filters.environment}
            />
            <FilterSelect
              allLabel="全部来源"
              onChange={(triggerType) => setFilters({ triggerType })}
              options={buildTriggerFilterOptions}
              value={filters.triggerType}
            />
          </>
        }
      >
        {content}
      </PageFrame>

      <BuildOperationDialogs getActiveFull={getActiveFull} operations={operations} />
      <BuildCreateDialog
        defaults={{ environment: filters.environment, moduleId: filters.moduleId }}
        environmentOptions={environmentOptions}
        isEnvironmentsFetching={isEnvironmentsFetching}
        isModulesFetching={isModulesFetching}
        isOpen={isCreating}
        moduleOptions={moduleOptions}
        onClose={() => {
          setIsCreating(false);
          setCreateError("");
        }}
        onSubmit={async (form) => {
          setCreateError("");
          try {
            const build = await createBuild(form);
            setIsCreating(false);
            showToast("已开始构建");
            navigate(`/builds/${encodeURIComponent(build.id)}`);
            await queryClient.invalidateQueries({ queryKey: buildsRootQueryKey });
          } catch (submitError) {
            setCreateError(
              submitError instanceof Error ? submitError.message : "没有提交成功，请重试",
            );
          }
        }}
        submitError={createError}
      />
    </>
  );
}
