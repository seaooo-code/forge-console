import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { Plus } from "lucide-react";
import { Link } from "react-router";

import { ModuleIcon } from "@/components/common/ModuleTree";
import { Button } from "@/components/ui/button";
import { BuildStatusBadge } from "@/pages/builds";
import { relativeTime } from "@/utils";

import type { ModuleRecord, ModuleRow } from "../types";

type ModulesColumnsOptions = {
  canBuild: (module: ModuleRecord) => boolean;
  onBuild: (module: ModuleRecord) => void;
  /** 没有选定应用时，模块名下面要写出应用名。 */
  showApplication: boolean;
};

type CellParams = ICellRendererParams<ModuleRow>;

export const describeDependency = ({ dependentCount, module }: ModuleRow) => {
  if (module.kind === "Common") {
    return dependentCount ? `被 ${dependentCount} 个模块依赖` : "还没有模块依赖它";
  }
  return module.commonModuleName ? `依赖 ${module.commonModuleName}` : "没有依赖";
};

export function buildModulesColumnDefs({
  canBuild,
  onBuild,
  showApplication,
}: ModulesColumnsOptions): ColDef<ModuleRow>[] {
  return [
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="flex min-w-0 items-center gap-3">
            <ModuleIcon isCommon={data.module.kind === "Common"} />
            <span className="min-w-0 leading-snug">
              <Link
                className="block truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                to={`/modules/${encodeURIComponent(data.module.id)}`}
              >
                {data.module.name}
              </Link>
              <span className="block truncate text-muted-foreground text-xs">
                {[showApplication ? data.module.applicationName : "", data.module.description]
                  .filter(Boolean)
                  .join("，") || "没有描述"}
              </span>
            </span>
          </span>
        ) : null,
      field: "module.name",
      flex: 1.5,
      headerName: "模块",
      minWidth: 180,
    },
    {
      colId: "dependency",
      flex: 1,
      headerName: "依赖关系",
      minWidth: 140,
      valueGetter: ({ data }) => (data ? describeDependency(data) : ""),
    },
    {
      cellClass: "text-muted-foreground",
      field: "module.repositoryFullName",
      flex: 1.2,
      headerName: "仓库",
      minWidth: 150,
    },
    {
      cellClass: "text-muted-foreground",
      field: "module.owner",
      flex: 0.7,
      headerName: "负责人",
      minWidth: 90,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data?.latestBuild ? (
          <span className="flex items-center gap-2">
            <BuildStatusBadge status={data.latestBuild.status} />
            <span className="text-muted-foreground">
              {relativeTime(data.latestBuild.createdAtRaw)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">还没有构建</span>
        ),
      colId: "latestBuild",
      flex: 1.1,
      headerName: "最近构建",
      minWidth: 180,
      sortable: false,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data && canBuild(data.module) ? (
          <Button
            data-module-row-action=""
            onClick={() => onBuild(data.module)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Plus />
            新建构建
          </Button>
        ) : null,
      colId: "actions",
      headerName: "操作",
      resizable: false,
      sortable: false,
      width: 136,
    },
  ];
}
