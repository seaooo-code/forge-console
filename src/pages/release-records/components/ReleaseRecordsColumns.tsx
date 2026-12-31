import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { Link } from "react-router";

import { RecordTile } from "@/components/layout";
import { EnvironmentName } from "@/pages/environments";
import { relativeTime } from "@/utils";

import type { ReleasePointerRecord } from "../types";
import { describeReleaseType } from "../utils";
import { ReleaseStatusBadge } from "./ReleaseBadges";

type CellParams = ICellRendererParams<ReleasePointerRecord>;

export const releaseTileTone = (release: ReleasePointerRecord) => {
  if (release.status !== "active") return "default";
  if (release.healthStatus === "unhealthy") return "failed";
  return release.releaseType === "gray" ? "gray" : "default";
};

export function buildReleaseRecordsColumnDefs(
  /** 没有选定应用时，模块名下面要写出应用名。 */
  showApplication: boolean,
): ColDef<ReleasePointerRecord>[] {
  return [
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="flex min-w-0 items-center gap-3">
            <RecordTile tone={releaseTileTone(data)}>{data.buildNumber || "无"}</RecordTile>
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
              to={`/release-records/${encodeURIComponent(data.id)}`}
            >
              {data.commit.title || (data.buildNumber ? "没有提交说明" : "构建已清理")}
            </Link>
            <span className="block truncate text-muted-foreground text-xs">
              {[
                data.buildBranch,
                data.commit.sha.slice(0, 7),
                data.channel && `渠道 ${data.channel}`,
              ]
                .filter(Boolean)
                .join("，")}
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
        data ? (
          <EnvironmentName environmentId={data.environment} fallback={data.environmentName} />
        ) : null,
      field: "environmentName",
      flex: 0.6,
      headerName: "环境",
      minWidth: 84,
    },
    {
      colId: "releaseType",
      flex: 0.6,
      headerName: "方式",
      minWidth: 96,
      valueGetter: ({ data }) => (data ? describeReleaseType(data) : ""),
    },
    {
      cellRenderer: ({ data }: CellParams) => (data ? <ReleaseStatusBadge release={data} /> : null),
      field: "status",
      flex: 0.7,
      headerName: "状态",
      minWidth: 104,
    },
    {
      cellClass: "text-muted-foreground",
      field: "operator",
      flex: 0.6,
      headerName: "操作人",
      minWidth: 90,
    },
    {
      cellClass: "text-muted-foreground",
      field: "createdAtRaw",
      flex: 0.7,
      headerName: "时间",
      minWidth: 100,
      valueFormatter: ({ value }) => relativeTime(value),
    },
  ];
}
