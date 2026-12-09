import type {
  ReleasePointerRecord,
  ReleaseRecordStatus,
  ReleaseRecordType,
  ReleaseRollout,
} from "../types";

export const releaseRecordStatusClass: Record<ReleaseRecordStatus, string> = {
  active: "bg-success/12 text-success",
  inactive: "bg-muted text-muted-foreground",
};

export const releaseRecordStatusLabels: Record<ReleaseRecordStatus, string> = {
  active: "生效中",
  inactive: "已失效",
};

export const releaseRecordTypeLabels: Record<ReleaseRecordType, string> = {
  full: "全量",
  gray: "灰度",
};

export function getReleaseRecordTypeLabel(
  record: Pick<ReleasePointerRecord, "grayPercentage" | "grayStrategy" | "releaseType">,
) {
  if (record.releaseType !== "gray") {
    return "全量";
  }

  if (record.grayStrategy === "targeted") {
    return "定向（已停用）";
  }
  if (record.grayStrategy === "percentage") {
    return "比例灰度";
  }
  return "灰度";
}

export function getReleaseRecordTargetLabel(
  record: Pick<ReleasePointerRecord, "grayPercentage" | "grayStrategy" | "releaseType">,
) {
  if (record.releaseType !== "gray") {
    return "默认访问路由";
  }

  if (record.grayStrategy === "targeted") {
    return "定向（已停用）";
  }
  if (record.grayStrategy === "percentage") {
    return `比例 ${record.grayPercentage}%`;
  }
  return "灰度";
}

/** 发布健康状态的文案和样式，状态含义见 forge-server/docs/release-health.md 第 5 节。 */
export const releaseHealthStatusMeta: Record<
  "no_reports" | "insufficient_data" | "healthy" | "unhealthy",
  { className: string; label: string }
> = {
  healthy: { className: "bg-success/12 text-success", label: "健康" },
  insufficient_data: { className: "bg-muted text-muted-foreground", label: "样本不足" },
  no_reports: { className: "bg-warning/14 text-warning", label: "无上报" },
  unhealthy: { className: "bg-destructive-soft text-destructive", label: "异常" },
};

/** 放量计划的状态文案，见 forge-server/docs/release-rollouts.md 第 3 节。 */
export const releaseRolloutStatusMeta: Record<
  ReleaseRollout["status"],
  { label: string; tone: "info" | "warning" | "muted" | "success" }
> = {
  completed: { label: "已走完计划", tone: "success" },
  ended: { label: "已结束", tone: "muted" },
  paused: { label: "已暂停", tone: "muted" },
  running: { label: "观察中", tone: "info" },
  waiting: { label: "停在当前比例", tone: "warning" },
};

/** 放量计划停在当前比例的原因。 */
export const releaseRolloutReasonLabels: Record<string, string> = {
  insufficient_data: "上报的用户数没达到判定下限，还不能确认健康",
  manual: "有人手动调整了比例，计划已暂停",
  no_reports: "没有收到客户端上报，无法确认健康",
  policy_disabled: "这个环境没有开启发布健康策略，没有判定就不推进",
  unhealthy: "判定为不健康，策略没有开启自动停用",
};
