import type { RoleRequestStatus } from "@/api/roles";
import type { StatusChipKind } from "@/components/common/StatusChip";

export const roleRequestStatus: Record<RoleRequestStatus, { kind: StatusChipKind; label: string }> =
  {
    approved: { kind: "ok", label: "已通过" },
    canceled: { kind: "canceled", label: "已撤回" },
    pending: { kind: "waiting", label: "待审批" },
    rejected: { kind: "failed", label: "没有通过" },
  };
