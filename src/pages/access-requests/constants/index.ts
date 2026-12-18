import type { RoleRequestStatus } from "@/api/roles";

export const roleRequestStatusLabels: Record<RoleRequestStatus, string> = {
  approved: "已通过",
  canceled: "已撤回",
  pending: "待审批",
  rejected: "已驳回",
};

export const roleRequestStatusVariants: Record<
  RoleRequestStatus,
  "success" | "neutral" | "warning" | "destructive"
> = {
  approved: "success",
  canceled: "neutral",
  pending: "warning",
  rejected: "destructive",
};
