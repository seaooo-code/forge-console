import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";

export type NotificationChannel = APISchemas["NotificationChannel"];
export type NotificationEvent = NotificationChannel["events"][number];
export type NotificationChannelCreateInput = APISchemas["NotificationChannelCreateRequest"];
export type NotificationChannelUpdateInput = APISchemas["NotificationChannelUpdateRequest"];
export type NotificationDelivery = APISchemas["NotificationDelivery"];

export const notificationChannelsQueryKey = (applicationSlug: string) =>
  ["notification-channels", applicationSlug] as const;

export const notificationDeliveriesQueryKey = (applicationSlug: string, channelId: string) =>
  ["notification-channels", applicationSlug, channelId, "deliveries"] as const;

const notificationAPIErrorMessages: Record<string, string> = {
  "application not found": "应用不存在",
  forbidden: "当前账号无权限管理该应用的通知",
  "internal server error": "服务端内部错误，请稍后重试",
  "invalid notification channel request": "通道参数无效，请检查 Webhook 地址和订阅事件",
  "notification channel not found": "通道不存在，可能已被删除",
  "notification send failed": "发送失败",
  "secret box not configured": "服务端未配置加密密钥，无法保存通道",
};

export class NotificationAPIError extends Error {
  readonly payload?: APIErrorPayload & { message?: string };
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload & { message?: string }) {
    const error = payload?.error;
    // 测试发送失败时，飞书给出的原因放在 message 里，直接展示出来方便排查。
    const base =
      (error && notificationAPIErrorMessages[error]) ||
      error ||
      `Request ${path} failed with ${status}`;
    super(payload?.message ? `${base}：${payload.message}` : base);
    this.name = "NotificationAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new NotificationAPIError(path, status, payload),
  { allowEmpty: true },
);

const channelsPath = (applicationSlug: string) =>
  `/api/v1/applications/${encodeURIComponent(applicationSlug)}/notification-channels`;

export async function fetchNotificationChannels(applicationSlug: string) {
  const payload = await fetchJSON<APISchemas["NotificationChannelsResponse"]>(
    channelsPath(applicationSlug),
  );
  return payload.channels;
}

export async function createNotificationChannel(
  applicationSlug: string,
  input: NotificationChannelCreateInput,
) {
  const payload = await fetchJSON<APISchemas["NotificationChannelDetailResponse"]>(
    channelsPath(applicationSlug),
    { body: JSON.stringify(input), method: "POST" },
  );
  return payload.channel;
}

export async function updateNotificationChannel(
  applicationSlug: string,
  channelId: string,
  input: NotificationChannelUpdateInput,
) {
  const payload = await fetchJSON<APISchemas["NotificationChannelDetailResponse"]>(
    `${channelsPath(applicationSlug)}/${encodeURIComponent(channelId)}`,
    { body: JSON.stringify(input), method: "PATCH" },
  );
  return payload.channel;
}

export async function deleteNotificationChannel(applicationSlug: string, channelId: string) {
  await fetchJSON<void>(`${channelsPath(applicationSlug)}/${encodeURIComponent(channelId)}`, {
    method: "DELETE",
  });
}

/** 同步发送测试消息，返回是否 @ 了操作人。 */
export async function sendTestNotification(applicationSlug: string, channelId: string) {
  return fetchJSON<APISchemas["NotificationTestResponse"]>(
    `${channelsPath(applicationSlug)}/${encodeURIComponent(channelId)}/test`,
    { method: "POST" },
  );
}

export async function fetchNotificationDeliveries(applicationSlug: string, channelId: string) {
  const payload = await fetchJSON<APISchemas["NotificationDeliveriesResponse"]>(
    `${channelsPath(applicationSlug)}/${encodeURIComponent(channelId)}/deliveries`,
  );
  return payload.deliveries;
}
