import type { ColDef, ICellRendererParams } from "ag-grid-community";

import { Badge } from "@/components/ui/badge";

import type { AuditLog } from "../types";
import { describeAuditResource, formatAuditTime, getAuditActionLabel } from "../utils";

/** 详情面板打开时只保留这些列。 */
const compactColumns = new Set(["createdAt", "actor", "action", "result"]);

export function buildAuditLogsColumnDefs(compact = false): ColDef<AuditLog>[] {
  const columns: ColDef<AuditLog>[] = [
    {
      field: "createdAt",
      flex: 0.9,
      headerName: "时间",
      minWidth: 168,
      valueFormatter: ({ value }) => formatAuditTime(String(value ?? "")),
    },
    {
      colId: "actor",
      field: "actorName",
      flex: 0.6,
      headerName: "操作人",
      minWidth: 100,
      valueFormatter: ({ data }) => data?.actorName || data?.actorUserId || "",
    },
    {
      field: "action",
      flex: 0.9,
      headerName: "动作",
      minWidth: 140,
      valueFormatter: ({ value }) => getAuditActionLabel(String(value ?? "")),
    },
    {
      colId: "resource",
      field: "resourceId",
      flex: 1,
      headerName: "资源",
      minWidth: 160,
      valueFormatter: ({ data }) => (data ? describeAuditResource(data) : ""),
    },
    {
      cellRenderer: ResultCell,
      colId: "result",
      field: "status",
      flex: 0.5,
      headerName: "结果",
      minWidth: 96,
    },
    {
      field: "ip",
      flex: 0.6,
      headerName: "IP",
      minWidth: 110,
    },
  ];
  return compact
    ? columns.filter((column) => compactColumns.has(column.colId ?? column.field ?? ""))
    : columns;
}

function ResultCell({ data }: ICellRendererParams<AuditLog>) {
  if (!data) {
    return null;
  }
  return data.success ? (
    <Badge variant="success">成功</Badge>
  ) : (
    <Badge variant="destructive">失败 {data.status}</Badge>
  );
}
