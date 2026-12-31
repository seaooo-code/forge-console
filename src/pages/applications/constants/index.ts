import type { APISchemas } from "@/api/client";

import type { ApplicationStatus, ApplicationStatusCode } from "../types";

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

export const applicationStatusChipKinds = {
  已下线: "canceled",
  维护中: "waiting",
  运行中: "ok",
} as const;

/** 应用标识，和后端 IsValidApplicationSlug 保持一致。 */
export const applicationSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 渠道标识：小写字母开头，最长 32 个字符。 */
export const channelCodePattern = /^[a-z][a-z0-9-]{0,31}$/;

/** 只允许飞书群自定义机器人的 Webhook，和后端 IsValidFeishuBotWebhookURL 保持一致。 */
export const feishuBotWebhookPattern =
  /^https:\/\/open\.feishu\.cn\/open-apis\/bot\/v2\/hook\/[A-Za-z0-9-]{8,128}$/;

type NotificationEvent = APISchemas["NotificationChannel"]["events"][number];

export const notificationEvents: { hint: string; id: NotificationEvent; label: string }[] = [
  {
    hint: "发布从正常变成异常时发一次，提醒模块负责人",
    id: "release.health_unhealthy",
    label: "启动失败率变高",
  },
  {
    hint: "灰度因为异常被自动停掉时",
    id: "release.auto_deactivated",
    label: "灰度自动停止",
  },
  {
    hint: "提醒应用负责人去审批",
    id: "role_request.created",
    label: "有人申请这个应用的权限",
  },
];

export const notificationEventLabel = (id: string) =>
  notificationEvents.find((event) => event.id === id)?.label ?? id;

export const notificationDeliveryStatusLabels: Record<string, string> = {
  failed: "没有送达",
  pending: "等待重试",
  sending: "正在发送",
  sent: "已送达",
};
