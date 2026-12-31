import type { ColDef, ICellRendererParams } from "ag-grid-community";

import { formatTime } from "@/utils";

import type { AuditLog } from "../types";
import { describeAuditResource, getAuditActionLabel } from "../utils";
import { AuditResultChip } from "./AuditResultChip";

export const auditLogsColumnDefs: ColDef<AuditLog>[] = [
  {
    field: "createdAt",
    flex: 0.8,
    headerName: "时间",
    minWidth: 130,
    valueFormatter: ({ value }) => formatTime(value),
  },
  {
    colId: "actor",
    flex: 0.7,
    headerName: "操作人",
    minWidth: 96,
    valueGetter: ({ data }) => data?.actorName || data?.actorUserId,
  },
  {
    cellClass: "font-medium",
    field: "action",
    flex: 1,
    headerName: "动作",
    minWidth: 130,
    valueFormatter: ({ value }) => getAuditActionLabel(value),
  },
  {
    cellClass: "text-muted-foreground",
    colId: "resource",
    flex: 1.4,
    headerName: "对象",
    minWidth: 150,
    valueGetter: ({ data }) => (data ? describeAuditResource(data) : ""),
  },
  {
    cellRenderer: ({ data }: ICellRendererParams<AuditLog>) =>
      data ? <AuditResultChip log={data} /> : null,
    field: "status",
    flex: 0.6,
    headerName: "结果",
    minWidth: 96,
  },
];
