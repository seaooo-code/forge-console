import { releaseRolloutReasonLabels } from "../constants";
import type { ReleaseEvent, ReleasePointerRecord } from "../types";

/** 发给谁：「全量」「灰度 20%」。 */
export function describeReleaseType(
  record: Pick<ReleasePointerRecord, "grayPercentage" | "grayStrategy" | "releaseType">,
) {
  if (record.releaseType !== "gray") return "全量";
  return record.grayStrategy === "targeted" ? "定向（已停用）" : `灰度 ${record.grayPercentage}%`;
}

/** 发布操作记录的一行说明。detail 字段见后端 ReleaseEvent。 */
export function describeReleaseEvent(event: ReleaseEvent) {
  const detail = event.detail as Record<string, unknown>;
  switch (event.kind) {
    case "created": {
      const channel = detail.channel ? `（渠道 ${String(detail.channel)}）` : "";
      const target = `${
        detail.releaseType === "gray" ? `灰度 ${String(detail.grayPercentage ?? 0)}%` : "全量"
      }${channel}`;
      return detail.rollbackFromReleaseId ? `从另一条发布回退，发布为${target}` : `发布为${target}`;
    }
    case "gray_percentage_updated":
      return `${detail.rollout ? "分阶段放量：" : ""}比例从 ${String(detail.from)}% 调到 ${String(detail.to)}%`;
    case "rollout_waiting":
      return `分阶段放量停在当前比例：${releaseRolloutReasonLabels[String(detail.reason)] ?? String(detail.reason)}`;
    case "rollout_completed":
      return "分阶段放量已走完计划，等待人工转全量";
    case "rollout_paused":
      return detail.reason === "manual" ? "手动调整了比例，分阶段放量已暂停" : "暂停分阶段放量";
    case "rollout_resumed":
      return "恢复分阶段放量";
    case "promoted_to_full":
      return `从 ${String(detail.fromPercentage)}% 灰度转为全量`;
    case "replaced":
      return "被新的发布替换";
    case "deactivated":
      if (detail.auto) {
        return `健康判定自动停用：启动失败率 ${formatPercent(detail.failureRate)}，阈值 ${formatPercent(detail.maxFailureRate)}`;
      }
      return detail.reason ? `停用：${String(detail.reason)}` : "停用";
    case "health_unhealthy": {
      const baseline =
        typeof detail.baselineFailureRate === "number"
          ? `，全量 ${formatPercent(detail.baselineFailureRate)}`
          : "";
      return `健康判定为异常：启动失败率 ${formatPercent(detail.failureRate)}（${String(detail.failedUsers ?? 0)} / ${
        Number(detail.launchedUsers ?? 0) + Number(detail.failedUsers ?? 0)
      } 个用户）${baseline}，阈值 ${formatPercent(detail.maxFailureRate)}`;
    }
    default:
      return event.kind;
  }
}

/** 把 0-1 的比例格式化为百分比，保留一位小数；不是数字时返回 "-"。 */
export function formatPercent(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "-";
}
