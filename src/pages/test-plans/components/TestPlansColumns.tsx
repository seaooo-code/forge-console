import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { Link } from "react-router";

import { EnvironmentName } from "@/pages/environments";

import type { TestPlanRecord } from "../api";
import { testPlanStatusLabels } from "../constants";
import { formatRemaining } from "../utils";

type CellParams = ICellRendererParams<TestPlanRecord>;

/** 进行中的写还剩多久，结束的写「已关闭」或「已过期」。 */
export const describeTestPlanExpiry = (plan: TestPlanRecord) =>
  plan.status === "open"
    ? formatRemaining(plan.expiresAt) || "已到期"
    : testPlanStatusLabels[plan.status];

export function buildTestPlansColumnDefs(
  /** 没有选定应用时，名称下面要写出应用名。 */
  showApplication: boolean,
): ColDef<TestPlanRecord>[] {
  return [
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <span className="min-w-0 leading-snug">
            <Link
              className="block truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              to={`/test-plans/${encodeURIComponent(data.id)}`}
            >
              {data.name}
            </Link>
            {showApplication ? (
              <span className="block truncate text-muted-foreground text-xs">
                {data.applicationName}
              </span>
            ) : null}
          </span>
        ) : null,
      field: "name",
      flex: 2,
      headerName: "名称",
      minWidth: 180,
    },
    {
      cellRenderer: ({ data }: CellParams) =>
        data ? (
          <EnvironmentName
            environmentId={data.environment}
            fallback={data.environmentName || data.environment}
          />
        ) : null,
      field: "environment",
      flex: 0.8,
      headerName: "环境",
      minWidth: 90,
    },
    {
      field: "itemCount",
      flex: 0.7,
      headerName: "模块",
      minWidth: 80,
      valueFormatter: ({ value }) => (value ? `${value} 个` : "还没有"),
    },
    {
      field: "memberCount",
      flex: 0.7,
      headerName: "账号",
      minWidth: 80,
      valueFormatter: ({ value }) => (value ? `${value} 人` : "还没有"),
    },
    {
      cellClass: "text-muted-foreground",
      field: "createdBy",
      flex: 0.8,
      headerName: "创建人",
      minWidth: 90,
    },
    {
      cellClass: "text-muted-foreground",
      field: "expiresAt",
      flex: 0.8,
      headerName: "到期",
      minWidth: 110,
      valueFormatter: ({ data }) => (data ? describeTestPlanExpiry(data) : ""),
    },
  ];
}
