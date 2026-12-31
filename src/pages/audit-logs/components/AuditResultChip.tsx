import { StatusChip } from "@/components/common/StatusChip";

import type { AuditLog } from "../types";

export function AuditResultChip({ log }: { log: AuditLog }) {
  return (
    <StatusChip kind={log.success ? "ok" : "failed"}>{log.success ? "成功" : "失败"}</StatusChip>
  );
}
