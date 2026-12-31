import { AppWindow, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import { ConsoleSearchInput } from "@/components/common/ConsoleControls";
import { ModuleIcon } from "@/components/common/ModuleTree";
import {
  DataTable,
  PageEmptyState,
  PageErrorState,
  PageFrame,
  RecordRow,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useApplicationScope } from "@/hooks/use-application-scope";
import { listHref, useListParams } from "@/hooks/use-list-params";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";
import { usePermission } from "@/hooks/use-permission";
import { BuildStatusBadge } from "@/pages/builds";
import { showToast } from "@/store/use-toast-store";

import { ModuleBuildDialog } from "./components/ModuleBuildDialog";
import { ModuleFormDialog } from "./components/ModuleFormDialog";
import { buildModulesColumnDefs, describeDependency } from "./components/ModulesColumns";
import { useModuleRows } from "./hooks";
import type { ModuleRecord } from "./types";

/** 模块列表：Common 模块排在前面，每行写明依赖关系和最近一次构建。 */
export function ModulesPage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const applicationId = useApplicationScope();
  const { can, canAnywhere } = usePermission();
  const { filters, setFilters } = useListParams({ q: "" });
  const { error, refetch, rows } = useModuleRows(applicationId);
  const [buildTarget, setBuildTarget] = useState<ModuleRecord | null>(null);
  const columnDefs = useMemo(
    () =>
      buildModulesColumnDefs({
        canBuild: (module) => can("build:create", module.applicationId),
        onBuild: setBuildTarget,
        showApplication: !applicationId,
      }),
    [applicationId, can],
  );

  const keyword = filters.q.trim().toLowerCase();
  const visibleRows = rows?.filter(({ module }) =>
    [module.name, module.id, module.description, module.repositoryFullName, module.owner].some(
      (text) => text?.toLowerCase().includes(keyword),
    ),
  );

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !rows) {
    content = (
      <PageErrorState message={error.message} onRetry={() => void refetch()} title="模块加载失败" />
    );
  } else if (rows?.length === 0) {
    content = (
      <PageEmptyState
        description="登记代码仓库和构建方式，就能开始构建和发布。"
        icon={AppWindow}
        title="还没有模块"
      />
    );
  } else if (visibleRows?.length === 0) {
    content = (
      <PageEmptyState
        action={
          <Button onClick={() => setFilters({ q: "" })} type="button" variant="outline">
            清除搜索
          </Button>
        }
        description="换个词试试，可以搜模块、仓库和负责人。"
        icon={Search}
        title={`没有找到“${filters.q.trim()}”`}
      />
    );
  } else if (visibleRows) {
    content = isPhone ? (
      <ul className="m-0 list-none p-0">
        {visibleRows.map((row) => (
          <RecordRow
            key={row.module.id}
            leading={
              <span className="flex w-12 shrink-0 justify-center">
                <ModuleIcon isCommon={row.module.kind === "Common"} />
              </span>
            }
            sub={`${row.module.description || "没有描述"}，${describeDependency(row)}`}
            title={row.module.name}
            to={`/modules/${encodeURIComponent(row.module.id)}`}
            trailing={row.latestBuild ? <BuildStatusBadge status={row.latestBuild.status} /> : null}
          />
        ))}
      </ul>
    ) : (
      <DataTable
        columnDefs={columnDefs}
        getRowId={({ data }) => data.module.id}
        onRowClicked={({ data }) =>
          data && navigate(`/modules/${encodeURIComponent(data.module.id)}`)
        }
        rowActionSelector="[data-module-row-action], a"
        rows={visibleRows}
      />
    );
  }

  return (
    <>
      <PageFrame
        actions={
          canAnywhere("module:create") ? (
            <Button onClick={() => navigate("/modules/new")} size="lg" type="button">
              <Plus />
              新建模块
            </Button>
          ) : null
        }
        scoped
        summary={rows ? `${rows.length} 个模块，每个模块单独构建和发布` : "正在加载"}
        title="模块"
        toolbar={
          rows?.length ? (
            <ConsoleSearchInput
              className="max-lg:w-full"
              onChange={(q) => setFilters({ q })}
              placeholder="搜索模块、仓库、负责人"
              value={filters.q}
            />
          ) : null
        }
      >
        {content}
      </PageFrame>
      {isCreating ? (
        <ModuleFormDialog
          applicationId={applicationId}
          onClose={() => navigate(listHref("/modules"), { replace: true })}
          onSaved={(module) => {
            showToast(`${module.name} 已创建，可以开始构建了`);
            navigate(`/modules/${encodeURIComponent(module.id)}`, { replace: true });
          }}
        />
      ) : null}
      {buildTarget ? (
        <ModuleBuildDialog module={buildTarget} onClose={() => setBuildTarget(null)} />
      ) : null}
    </>
  );
}
