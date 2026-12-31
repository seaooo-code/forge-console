import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { Link } from "react-router";

import { RecordTile } from "@/components/layout";
import { EnvironmentName } from "@/pages/environments";
import { relativeTime } from "@/utils";

import type { useBuildOperations } from "../hooks";
import type { BuildReleaseState, BuildRunRecord } from "../types";
import { describeReleaseState } from "../utils";
import { BuildRowAction } from "./BuildRowAction";
import { BuildStatusBadge } from "./BuildStatusBadge";

type BuildsColumnsOptions = {
  getReleaseState: (build: BuildRunRecord) => BuildReleaseState;
  operations: ReturnType<typeof useBuildOperations>;
  /** 没有选定应用时，模块名下面要写出应用名。 */
  showApplication: boolean;
};

type CellParams = ICellRendererParams<BuildRunRecord>;

export const buildTileTone = (build: BuildRunRecord, state: BuildReleaseState) => {
  if (build.status === "failed") return "failed";
  return state.kind === "gray" ? "gray" : "default";
};

export function buildBuildsColumnDefs({
  getReleaseState,
  operations,
  showApplication,
}: BuildsColumnsOptions): ColDef<BuildRunRecord>[] {
  return [
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="flex min-w-0 items-center gap-3">
            <RecordTile tone={buildTileTone(data, getReleaseState(data))}>{data.number}</RecordTile>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-medium">{data.module}</span>
              {showApplication ? (
                <span className="block truncate text-muted-foreground text-xs">
                  {data.application}
                </span>
              ) : null}
            </span>
          </span>
        ) : null,
      field: "module",
      flex: 1,
      headerName: "构建",
      minWidth: 150,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="min-w-0 leading-snug">
            <Link
              className="block truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              to={`/builds/${encodeURIComponent(data.id)}`}
            >
              {data.commit.title || (data.commitSha ? "没有提交说明" : "还没有取到提交")}
            </Link>
            <span className="block truncate text-muted-foreground text-xs">
              {[data.branch, data.commitSha.slice(0, 7)].filter(Boolean).join("，")}
            </span>
          </span>
        ) : null,
      colId: "commit",
      flex: 1.8,
      headerName: "提交",
      minWidth: 180,
      sortable: false,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? <EnvironmentName environmentId={data.environment} fallback={data.version} /> : null,
      field: "version",
      headerName: "环境",
      minWidth: 84,
      flex: 0.6,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? <BuildStatusBadge status={data.status} /> : null,
      field: "status",
      flex: 0.7,
      headerName: "构建状态",
      minWidth: 104,
    },
    {
      cellRenderer: ({ data }: CellParams) => {
        if (!data) return null;
        const state = getReleaseState(data);
        const isQuiet = data.status !== "success" || state.kind === "rollback";
        return (
          <span className={isQuiet ? "text-muted-foreground" : ""}>
            {describeReleaseState(data, state)}
          </span>
        );
      },
      colId: "releaseState",
      flex: 0.7,
      headerName: "线上状态",
      minWidth: 100,
      sortable: false,
    },
    {
      cellClass: "text-muted-foreground tabular-nums",
      field: "duration",
      flex: 0.6,
      headerName: "耗时",
      minWidth: 90,
      sortable: false,
    },
    {
      cellClass: "text-muted-foreground",
      field: "createdAtRaw",
      flex: 0.7,
      headerName: "时间",
      minWidth: 96,
      valueFormatter: ({ value }) => relativeTime(value),
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="flex w-full justify-end" data-build-row-action="true">
            <BuildRowAction
              build={data}
              operations={operations}
              releaseState={getReleaseState(data)}
            />
          </span>
        ) : null,
      colId: "actions",
      headerClass: "ag-right-aligned-header",
      headerName: "操作",
      // 操作列固定在右侧，窄屏横向滚动时始终可见。
      lockPinned: true,
      pinned: "right",
      resizable: false,
      sortable: false,
      width: 120,
    },
  ];
}
