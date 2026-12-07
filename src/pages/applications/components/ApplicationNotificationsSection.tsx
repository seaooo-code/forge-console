import { ChevronDown, ChevronRight, PenLine, Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import type { NotificationChannel } from "../api/notification-channels";
import { notificationDeliveryStatusLabels, notificationEventLabels } from "../constants";
import { useApplicationNotifications, useNotificationDeliveries } from "../hooks";
import { NotificationChannelFormDrawer } from "./NotificationChannelFormDrawer";

/**
 * 应用的通知通道：发布健康出现问题时发到飞书群。规则见 forge-server/docs/notifications.md。
 * 所有成员都能看通道和投递记录；新建、编辑、删除和测试发送只给能修改应用的人。
 */
export function ApplicationNotificationsSection({
  applicationSlug,
  canManage,
}: {
  applicationSlug: string;
  canManage: boolean;
}) {
  const {
    cancelDelete,
    channels,
    closeForm,
    confirmDelete,
    deleteTarget,
    formTarget,
    isDeleting,
    isLoading,
    isTesting,
    loadError,
    notice,
    openForm,
    requestDelete,
    saveChannel,
    testChannel,
  } = useApplicationNotifications(applicationSlug);

  return (
    <>
      <SectionCard
        title="通知"
        description="发布健康出现问题时，把消息发到飞书群，并 @ 模块负责人。第一期只支持飞书群自定义机器人。"
        actions={
          canManage ? (
            <Button size="sm" onClick={() => openForm(null)}>
              <Plus className="size-4" />
              新建通道
            </Button>
          ) : null
        }
      >
        <div className="space-y-3">
          {notice ? (
            <Alert variant={notice.tone === "success" ? "success" : "danger"}>{notice.text}</Alert>
          ) : null}
          {loadError ? <Alert variant="danger">{loadError.message}</Alert> : null}
          {!isLoading && !loadError && channels.length === 0 ? (
            <div className="rounded-md bg-surface-2 px-3 py-6 text-center text-muted-foreground text-sm">
              还没有通知通道。发布健康出现问题时不会发送任何消息。
            </div>
          ) : null}
          {channels.map((channel) => (
            <NotificationChannelRow
              key={channel.id}
              applicationSlug={applicationSlug}
              canManage={canManage}
              channel={channel}
              isTesting={isTesting}
              onDelete={() => requestDelete(channel)}
              onEdit={() => openForm(channel)}
              onTest={() => testChannel(channel)}
            />
          ))}
        </div>
      </SectionCard>

      {formTarget !== undefined ? (
        <NotificationChannelFormDrawer
          channel={formTarget ?? undefined}
          onClose={closeForm}
          onSubmit={saveChannel}
        />
      ) : null}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        isPending={isDeleting}
        title="删除通知通道"
        description={
          deleteTarget
            ? `确认删除通道「${deleteTarget.name}」？删除后不再发送消息，历史投递记录一并删除。`
            : ""
        }
        confirmLabel="删除通道"
        tone="danger"
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    </>
  );
}

function NotificationChannelRow({
  applicationSlug,
  canManage,
  channel,
  isTesting,
  onDelete,
  onEdit,
  onTest,
}: {
  applicationSlug: string;
  canManage: boolean;
  channel: NotificationChannel;
  isTesting: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onTest: () => void;
}) {
  const [showDeliveries, setShowDeliveries] = useState(false);

  return (
    <div className="rounded-md bg-surface-2">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-foreground text-sm">{channel.name}</span>
            <Badge variant="outline" className="text-muted-foreground">
              飞书群机器人 {channel.webhookPreview}
            </Badge>
            {channel.enabled ? null : <Badge variant="outline">已停用</Badge>}
          </div>
          <div className="truncate text-muted-foreground text-xs">
            {channel.events.map((event) => notificationEventLabels[event] ?? event).join("、")}
            {channel.hasSecret ? " · 已开启签名校验" : ""}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={showDeliveries}
            onClick={() => setShowDeliveries((value) => !value)}
          >
            {showDeliveries ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
            )}
            投递记录
          </Button>
          {canManage ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isTesting}
                onClick={onTest}
              >
                <Send className="size-4" />
                测试发送
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label={`编辑通知通道 ${channel.name}`}
                onClick={onEdit}
              >
                <PenLine className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8 text-destructive hover:bg-destructive-soft hover:text-destructive"
                aria-label={`删除通知通道 ${channel.name}`}
                onClick={onDelete}
              >
                <Trash2 className="size-4" />
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {showDeliveries ? (
        <NotificationDeliveries applicationSlug={applicationSlug} channelId={channel.id} />
      ) : null}
    </div>
  );
}

/** 通道最近 20 条投递。失败原因直接展示，方便发现机器人被移出群、地址失效等问题。 */
function NotificationDeliveries({
  applicationSlug,
  channelId,
}: {
  applicationSlug: string;
  channelId: string;
}) {
  const deliveriesQuery = useNotificationDeliveries(applicationSlug, channelId, true);
  const deliveries = deliveriesQuery.data ?? [];

  return (
    <div className="border-border border-t px-3 py-2.5 text-xs">
      {deliveriesQuery.error ? (
        <Alert variant="danger">{deliveriesQuery.error.message}</Alert>
      ) : null}
      {!deliveriesQuery.isLoading && !deliveriesQuery.error && deliveries.length === 0 ? (
        <div className="text-muted-foreground">还没有投递记录。</div>
      ) : null}
      <ul className="space-y-1.5">
        {deliveries.map((delivery) => (
          <li key={delivery.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-muted-foreground tabular-nums">
              {new Date(delivery.createdAt).toLocaleString()}
            </span>
            <span className="text-foreground">
              {notificationEventLabels[delivery.eventType] ?? delivery.eventType}
            </span>
            <Badge variant="outline" className="text-muted-foreground">
              {notificationDeliveryStatusLabels[delivery.status] ?? delivery.status}
              {delivery.attempts > 1 ? ` · 第 ${delivery.attempts} 次` : ""}
            </Badge>
            {delivery.lastError ? (
              <span className="break-all text-destructive">{delivery.lastError}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
