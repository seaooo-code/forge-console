import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, PageEmptyState, PageErrorState } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import {
  createNotificationChannel,
  deleteNotificationChannel,
  fetchNotificationChannels,
  fetchNotificationDeliveries,
  type NotificationChannel,
  notificationChannelsQueryKey,
  notificationDeliveriesQueryKey,
  sendTestNotification,
  updateNotificationChannel,
} from "../api/notification-channels";
import { notificationDeliveryStatusLabels, notificationEventLabel } from "../constants";
import { NotificationChannelDialog } from "./NotificationChannelDialog";

type OpenDialog = { channel?: NotificationChannel; kind: "delete" | "form" } | null;

export function ApplicationNotificationsTab({
  applicationSlug,
  canManage,
}: {
  applicationSlug: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const queryKey = notificationChannelsQueryKey(applicationSlug);
  const {
    data: channels,
    error,
    refetch,
  } = useQuery({ queryFn: () => fetchNotificationChannels(applicationSlug), queryKey });
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [openDeliveriesId, setOpenDeliveriesId] = useState("");
  const test = useMutation({
    mutationFn: (channel: NotificationChannel) => sendTestNotification(applicationSlug, channel.id),
    onSuccess: (result) =>
      showToast(
        result.mentioned
          ? "测试消息已发送，并提醒了你，去飞书群看看"
          : "测试消息已发送，但没能提醒你，因为你没有绑定飞书账号",
      ),
  });

  if (error) {
    return (
      <PageErrorState message={error.message} onRetry={() => void refetch()} title="通知加载失败" />
    );
  }
  if (!channels) return <div className="h-60 animate-pulse rounded-[22px] bg-card" />;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">
          出问题时发到飞书群，并提醒模块负责人。目前只支持飞书群机器人。
        </p>
        {canManage ? (
          <Button
            className="max-sm:w-full"
            onClick={() => setDialog({ kind: "form" })}
            type="button"
          >
            <Plus />
            新建通知
          </Button>
        ) : null}
      </div>
      {test.error ? (
        <Alert className="mb-3" variant="danger">
          {/* 错误信息已经包含飞书给出的原因。 */}
          测试消息没有发出去：{test.error.message}
        </Alert>
      ) : null}
      {channels.length ? (
        <ul className="m-0 grid list-none gap-3 p-0">
          {channels.map((channel) => {
            const isOpen = openDeliveriesId === channel.id;
            return (
              <EntityCard
                actions={
                  canManage ? (
                    <>
                      <Button
                        loading={test.isPending && test.variables.id === channel.id}
                        onClick={() => test.mutate(channel)}
                        type="button"
                        variant="outline"
                      >
                        <Send />
                        发一条测试
                      </Button>
                      <Button
                        aria-label={`编辑通知 ${channel.name}`}
                        onClick={() => setDialog({ channel, kind: "form" })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        aria-label={`删除通知 ${channel.name}`}
                        onClick={() => setDialog({ channel, kind: "delete" })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : null
                }
                footer={
                  <>
                    <Button
                      aria-expanded={isOpen}
                      className="-ml-3"
                      onClick={() => setOpenDeliveriesId(isOpen ? "" : channel.id)}
                      type="button"
                      variant="ghost"
                    >
                      发送记录
                      <ChevronDown className={cn("transition-transform", isOpen && "rotate-180")} />
                    </Button>
                    {isOpen ? (
                      <NotificationDeliveries
                        applicationSlug={applicationSlug}
                        channelId={channel.id}
                      />
                    ) : null}
                  </>
                }
                icon={Bell}
                key={channel.id}
                meta={[
                  {
                    label: "通知内容",
                    value: channel.events.map(notificationEventLabel).join("、"),
                  },
                ]}
                status={
                  <StatusChip className="bg-background" kind={channel.enabled ? "ok" : "canceled"}>
                    {channel.enabled ? "已启用" : "已停用"}
                  </StatusChip>
                }
                sub={`机器人地址末尾 ${channel.webhookPreview}${
                  channel.hasSecret ? "，已开启签名校验" : ""
                }`}
                title={channel.name}
              />
            );
          })}
        </ul>
      ) : (
        <PageEmptyState
          description="发布出问题时，不会有人收到消息。"
          icon={Bell}
          title="还没有通知"
        />
      )}

      {dialog?.kind === "form" ? (
        <NotificationChannelDialog
          channel={dialog.channel}
          onClose={() => setDialog(null)}
          onSubmit={async (form) => {
            const input = {
              enabled: form.enabled,
              events: form.events,
              name: form.name.trim(),
              secret: form.secret.trim(),
              webhookUrl: form.webhookUrl.trim(),
            };
            await (dialog.channel
              ? updateNotificationChannel(applicationSlug, dialog.channel.id, input)
              : createNotificationChannel(applicationSlug, { ...input, type: "feishu_bot" }));
            await queryClient.invalidateQueries({ queryKey });
            setDialog(null);
            showToast("通知已保存，可以发一条测试看看");
          }}
        />
      ) : null}
      {dialog?.kind === "delete" && dialog.channel ? (
        <DeleteDialog
          description="以后出问题不再发到这个群，发送记录会一起删除。"
          name={`通知 ${dialog.channel.name}`}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteNotificationChannel(applicationSlug, dialog.channel?.id ?? "");
            await queryClient.invalidateQueries({ queryKey });
            setDialog(null);
            showToast("通知已删除");
          }}
        />
      ) : null}
    </>
  );
}

/** 最近 20 条发送记录。失败原因直接写出来，方便发现机器人被移出群、地址失效等问题。 */
function NotificationDeliveries({
  applicationSlug,
  channelId,
}: {
  applicationSlug: string;
  channelId: string;
}) {
  const { data: deliveries, error } = useQuery({
    queryFn: () => fetchNotificationDeliveries(applicationSlug, channelId),
    queryKey: notificationDeliveriesQueryKey(applicationSlug, channelId),
    // 发送状态随时在变，每次展开都重新拉取。
    staleTime: 0,
  });

  if (error) return <Alert variant="danger">{error.message}</Alert>;
  return (
    <div className="rounded-xl bg-background px-3.5 py-3 text-sm">
      {deliveries?.length ? (
        <ul className="m-0 grid list-none gap-3 p-0">
          {deliveries.map((delivery) => (
            <li className="flex flex-wrap items-center gap-x-3 gap-y-1" key={delivery.id}>
              <StatusChip
                kind={
                  delivery.status === "sent"
                    ? "ok"
                    : delivery.status === "failed"
                      ? "failed"
                      : "waiting"
                }
              >
                {notificationDeliveryStatusLabels[delivery.status] ?? delivery.status}
              </StatusChip>
              <span>{notificationEventLabel(delivery.eventType)}</span>
              <span className="text-muted-foreground">
                {formatTime(delivery.createdAt)}
                {delivery.attempts > 1 ? `，发了 ${delivery.attempts} 次` : ""}
              </span>
              {delivery.lastError ? (
                <span className="w-full text-destructive [overflow-wrap:anywhere]">
                  {delivery.lastError}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-muted-foreground">{deliveries ? "还没有发送过。" : "正在加载"}</p>
      )}
    </div>
  );
}
