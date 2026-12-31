import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Rocket, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import { buildsSnapshotQueryKey } from "@/api/builds";
import { createBuildRelease } from "@/api/releases";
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
import { showToast } from "@/store/use-toast-store";
import { relativeTime, toBuildReleaseInput } from "@/utils";

import { releaseRecordsSnapshotQueryKey } from "./api/release-records-snapshot";
import { CreateReleaseDialog, type CreateReleaseFormState } from "./components/CreateReleaseDialog";
import { ReleaseStatusBadge } from "./components/ReleaseBadges";
import { buildReleaseRecordsColumnDefs, releaseTileTone } from "./components/ReleaseRecordsColumns";
import { releaseStatusFilters, releaseTypeFilterOptions } from "./constants";
import { useReleaseRecordsData } from "./hooks";
import type { ReleaseRecordsFilters } from "./types";
import { describeReleaseType } from "./utils";

const emptyFilters = { environment: "", moduleId: "", releaseType: "", status: "" };

export function ReleaseRecordsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const canCreateRelease = usePermission().canAnywhere("release:create");
  const applicationId = useApplicationScope();
  const {
    filters: listFilters,
    page,
    pageSize,
    setFilters,
    setPage,
    setPageSize,
  } = useListParams(emptyFilters);
  const filters = { ...listFilters, applicationId } as ReleaseRecordsFilters;
  const [isCreating, setIsCreating] = useState(false);
  const {
    applicationSlugByModuleId,
    environmentOptions,
    error,
    moduleOptions,
    refetch,
    snapshot,
    successfulBuilds,
  } = useReleaseRecordsData(filters, page, pageSize, isCreating);
  const columnDefs = useMemo(() => buildReleaseRecordsColumnDefs(!applicationId), [applicationId]);
  const createMutation = useMutation({
    mutationFn: (form: CreateReleaseFormState) =>
      createBuildRelease(toBuildReleaseInput(form.buildRecordId, form)),
    onSuccess: async (created) => {
      setIsCreating(false);
      showToast("发布已生效");
      // 直接打开新发布的详情，调比例、推进放量都在详情里做。
      navigate(`/release-records/${encodeURIComponent(created.id)}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: releaseRecordsSnapshotQueryKey }),
        queryClient.invalidateQueries({ queryKey: buildsSnapshotQueryKey() }),
      ]);
    },
  });

  const counts = snapshot?.summary;
  const records = snapshot?.records ?? [];

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !snapshot) {
    content = (
      <PageErrorState
        message={error.message}
        onRetry={() => void refetch()}
        title="发布记录加载失败"
      />
    );
  } else if (snapshot?.pagination.total === 0) {
    content = Object.values(listFilters).some(Boolean) ? (
      <PageEmptyState
        action={
          <Button onClick={() => setFilters(emptyFilters)} type="button" variant="outline">
            清除筛选
          </Button>
        }
        description="换个条件，或者清除全部筛选。"
        icon={Search}
        title="没有符合条件的发布"
      />
    ) : (
      <PageEmptyState
        description="构建成功后，可以把它发布给用户。"
        icon={Rocket}
        title="还没有发布过"
      />
    );
  } else if (snapshot) {
    content = (
      <>
        {isPhone ? (
          <ul className="m-0 list-none p-0">
            {records.map((release) => (
              <RecordRow
                key={release.id}
                leading={
                  <RecordTile tone={releaseTileTone(release)}>
                    {release.buildNumber || "无"}
                  </RecordTile>
                }
                sub={[
                  release.module,
                  release.environmentName,
                  release.releaseType === "gray" && describeReleaseType(release),
                  relativeTime(release.createdAtRaw),
                ]
                  .filter(Boolean)
                  .join("，")}
                title={release.commit.title || release.buildBranch || "构建已清理"}
                to={`/release-records/${encodeURIComponent(release.id)}`}
                trailing={<ReleaseStatusBadge release={release} />}
              />
            ))}
          </ul>
        ) : (
          <DataTable
            columnDefs={columnDefs}
            getRowId={({ data }) => data.id}
            onRowClicked={({ data }) =>
              data && navigate(`/release-records/${encodeURIComponent(data.id)}`)
            }
            rowActionSelector="a"
            rows={records}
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
        actions={
          canCreateRelease ? (
            <Button
              loading={isCreating && !successfulBuilds}
              onClick={() => {
                createMutation.reset();
                setIsCreating(true);
              }}
              size="lg"
              type="button"
            >
              {isCreating && !successfulBuilds ? null : <Plus />}
              新建发布
            </Button>
          ) : null
        }
        filters={
          <FilterPills
            items={releaseStatusFilters.map((item) => ({
              count: counts?.[item.key],
              id: item.id,
              label: item.label,
            }))}
            onChange={(status) => setFilters({ status })}
            value={filters.status}
          />
        }
        scoped
        summary={counts ? `${counts.active} 条正在生效` : "正在加载"}
        title="发布记录"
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
              allLabel="全部方式"
              onChange={(releaseType) => setFilters({ releaseType })}
              options={releaseTypeFilterOptions}
              value={filters.releaseType}
            />
          </>
        }
      >
        {content}
      </PageFrame>

      {isCreating && successfulBuilds ? (
        <CreateReleaseDialog
          applicationSlugByModuleId={applicationSlugByModuleId}
          builds={successfulBuilds}
          defaults={{ environment: filters.environment, moduleId: filters.moduleId }}
          isSubmitting={createMutation.isPending}
          onClose={() => setIsCreating(false)}
          onSubmit={(form) => createMutation.mutate(form)}
          submitError={createMutation.error?.message ?? ""}
        />
      ) : null}
    </>
  );
}
