import type {
  ApplicationEnvironmentRecord,
  ApplicationEnvironmentStatus,
  ApplicationEnvironmentStatusCode,
  ApplicationListFilters,
  ApplicationModuleRecord,
  ApplicationStatus,
  ApplicationStatusCode,
} from "../types";

export const applicationStatusCodes: ReadonlySet<ApplicationStatusCode> = new Set([
  "running",
  "maintenance",
  "offline",
]);

export const applicationStatusCodeByLabel: Record<ApplicationStatus, ApplicationStatusCode> = {
  已下线: "offline",
  维护中: "maintenance",
  运行中: "running",
};

export const applicationStatusLabelByCode: Record<ApplicationStatusCode, ApplicationStatus> = {
  maintenance: "维护中",
  offline: "已下线",
  running: "运行中",
};

export const emptyApplicationListFilters: ApplicationListFilters = {
  keyword: "",
  owner: "",
  platform: "",
  status: "",
};

export const applicationStatusClass: Record<ApplicationStatus, string> = {
  已下线: "bg-muted text-muted-foreground",
  维护中: "bg-warning/14 text-warning",
  运行中: "bg-success/12 text-success",
};

export const applicationEnvironmentStatusClass: Record<
  ApplicationEnvironmentRecord["status"],
  string
> = {
  健康: "bg-success/12 text-success",
  灰度中: "bg-warning/14 text-warning",
  维护中: "bg-muted text-muted-foreground",
};

export const applicationEnvironmentStatusLabelByCode: Record<
  ApplicationEnvironmentStatusCode,
  ApplicationEnvironmentStatus
> = {
  gray: "灰度中",
  healthy: "健康",
  maintenance: "维护中",
};

export const applicationModuleKindClass: Record<ApplicationModuleRecord["kind"], string> = {
  Common: "bg-warning/14 text-warning",
  Feature: "bg-info-soft text-info",
};

/** 只允许飞书群自定义机器人的 Webhook，和后端 IsValidFeishuBotWebhookURL 保持一致。 */
export const feishuBotWebhookPattern =
  /^https:\/\/open\.feishu\.cn\/open-apis\/bot\/v2\/hook\/[A-Za-z0-9-]{8,128}$/;

export const notificationEventHealthUnhealthy = "release.health_unhealthy" as const;
export const notificationEventAutoDeactivated = "release.auto_deactivated" as const;
export const notificationEventRoleRequestCreated = "role_request.created" as const;

export const notificationEventLabels: Record<string, string> = {
  [notificationEventAutoDeactivated]: "灰度自动停用",
  [notificationEventHealthUnhealthy]: "启动失败率不健康",
  [notificationEventRoleRequestCreated]: "权限申请",
};

export const notificationDeliveryStatusLabels: Record<string, string> = {
  failed: "已放弃",
  pending: "等待重试",
  sending: "发送中",
  sent: "已发送",
};
