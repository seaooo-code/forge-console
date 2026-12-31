import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";

import type { AuditLog, AuditLogsFilters, AuditLogsSnapshot } from "../types";

export const auditLogsQueryKey = ["audit-logs"] as const;
export const auditLogDetailQueryKey = (logId: string) => ["audit-log-detail", logId] as const;

const auditAPIErrorMessages: Record<string, string> = {
  "audit log not found": "没有找到这条日志，可能已经超过 365 天",
  forbidden: "你没有查看审计日志的权限",
  "invalid audit log filter": "筛选条件不对，请清除筛选后再试",
};

export class AuditAPIError extends Error {
  readonly payload?: APIErrorPayload;
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload) {
    const error = payload?.error;
    super(
      error ? (auditAPIErrorMessages[error] ?? error) : `Request ${path} failed with ${status}`,
    );
    this.name = "AuditAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new AuditAPIError(path, status, payload),
);

export async function fetchAuditLogs(
  filters: AuditLogsFilters & { page: number; pageSize: number },
): Promise<AuditLogsSnapshot> {
  const searchParams = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
  });
  if (filters.resourceType) {
    searchParams.set("resourceType", filters.resourceType);
  }
  if (filters.result) {
    searchParams.set("result", filters.result);
  }
  const payload = await fetchJSON<APISchemas["AuditLogsResponse"]>(
    `/api/v1/audit-logs?${searchParams.toString()}`,
  );
  return { logs: payload.logs, pagination: payload.pagination };
}

export async function fetchAuditLog(logId: string): Promise<AuditLog> {
  const payload = await fetchJSON<APISchemas["AuditLogDetailResponse"]>(
    `/api/v1/audit-logs/${encodeURIComponent(logId)}`,
  );
  return payload.log;
}
