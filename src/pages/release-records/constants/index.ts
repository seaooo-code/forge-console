import type { StatusChipKind } from "@/components/common/StatusChip";

import type { ReleaseHealth, ReleaseRecordStatus, ReleaseRollout } from "../types";

export const releaseRecordStatusLabels: Record<ReleaseRecordStatus, string> = {
  active: "生效中",
  inactive: "已结束",
};

export const releaseStatusFilters = [
  { id: "", key: "total", label: "全部" },
  { id: "active", key: "active", label: "生效中" },
  { id: "inactive", key: "inactive", label: "已结束" },
] as const;

export const releaseTypeFilterOptions = [
  { label: "全量", value: "full" as const },
  { label: "灰度", value: "gray" as const },
];

/** 发布健康状态的文案，状态含义见 forge-server/docs/release-health.md 第 5 节。 */
export const releaseHealthStatusMeta: Record<
  ReleaseHealth["status"],
  { kind: StatusChipKind; label: string }
> = {
  healthy: { kind: "ok", label: "健康" },
  insufficient_data: { kind: "none", label: "样本不足" },
  no_reports: { kind: "none", label: "没有上报" },
  unhealthy: { kind: "failed", label: "异常" },
};

/** 放量计划的状态文案，见 forge-server/docs/release-rollouts.md 第 3 节。 */
export const releaseRolloutStatusMeta: Record<
  ReleaseRollout["status"],
  { kind: StatusChipKind; label: string }
> = {
  completed: { kind: "ok", label: "已走完计划" },
  ended: { kind: "none", label: "已结束" },
  paused: { kind: "canceled", label: "已暂停" },
  running: { kind: "running", label: "观察中" },
  waiting: { kind: "waiting", label: "停在当前比例" },
};

/** 放量计划停在当前比例的原因。 */
export const releaseRolloutReasonLabels: Record<string, string> = {
  insufficient_data: "上报的用户数没达到判定下限，还不能确认健康",
  manual: "有人手动调整了比例，计划已暂停",
  no_reports: "没有收到客户端上报，无法确认健康",
  policy_disabled: "这个环境没有开启发布健康策略，没有判定就不推进",
  unhealthy: "判定为不健康，策略没有开启自动停用",
};
