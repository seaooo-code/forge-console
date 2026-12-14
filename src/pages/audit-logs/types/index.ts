import type { APISchemas } from "@/api/client";

export type AuditLog = APISchemas["AuditLog"];

export type AuditLogResult = "" | "success" | "failure";

export type AuditLogsFilters = {
  resourceType: string;
  result: AuditLogResult;
};

export type AuditLogsSnapshot = {
  logs: AuditLog[];
  pagination: APISchemas["Pagination"];
};
