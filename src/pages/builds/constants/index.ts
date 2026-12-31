import type { StatusChipKind } from "@/components/common/StatusChip";

import type { BuildPlatform, BuildRecordDetail, BuildRunStatus, BuildTriggerType } from "../types";

export const buildStatusChipKinds: Record<BuildRunStatus, StatusChipKind> = {
  canceled: "canceled",
  failed: "failed",
  queued: "waiting",
  running: "running",
  success: "ok",
};

/** 列表标题下的状态筛选，id 与构建列表接口的 status 取值一致；空字符串表示全部。 */
export const buildStatusFilters = [
  { id: "", key: "total", label: "全部" },
  { id: "running", key: "running", label: "构建中" },
  { id: "pending", key: "queued", label: "排队中" },
  { id: "failed", key: "failed", label: "失败" },
  { id: "succeeded", key: "success", label: "成功" },
  { id: "canceled", key: "canceled", label: "已取消" },
] as const;

export const buildStatusLabels: Record<BuildRunStatus, string> = {
  canceled: "已取消",
  failed: "失败",
  queued: "排队中",
  running: "构建中",
  success: "成功",
};

export const buildTriggerLabels: Record<BuildTriggerType, string> = {
  manual: "手动构建",
  webhook: "推送代码",
};

export const buildTriggerFilterOptions = (
  Object.keys(buildTriggerLabels) as BuildTriggerType[]
).map((value) => ({ label: buildTriggerLabels[value], value }));

export const buildPlatformLabels: Record<BuildPlatform, string> = {
  android: "Android",
  harmonyos: "HarmonyOS",
  ios: "iOS",
};

export const repositoryProviderLabels: Record<BuildRecordDetail["repositoryProvider"], string> = {
  github: "GitHub",
  gitlab: "GitLab",
};

/** 构建详情轮询间隔：状态 5 秒一次，日志按后端方案 2 秒一次。 */
export const buildDetailRefetchIntervalMs = 5000;

export const buildLogsRefetchIntervalMs = 2000;
/** 构建列表有排队或执行中的构建时的轮询间隔。 */
export const buildListRefetchIntervalMs = 5000;
