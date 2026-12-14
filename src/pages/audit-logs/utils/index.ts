import { auditActionLabels, auditResourceTypeLabels } from "../constants";
import type { AuditLog } from "../types";

export function formatAuditTime(value: string) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("zh-CN", { hour12: false });
}

/** 动作中文名；没登记的显示原值，例如未登记路由的「post /xxx」。 */
export const getAuditActionLabel = (action: string) => auditActionLabels[action] ?? action;

/** 「存储 storage-1」这样的资源描述，没有资源 ID 时只显示类型。 */
export function describeAuditResource(log: AuditLog) {
  const type = auditResourceTypeLabels[log.resourceType] ?? log.resourceType;
  return log.resourceId ? `${type} ${log.resourceId}` : type;
}
