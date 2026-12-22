import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/common/Drawer";
import { Field } from "@/components/common/Field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

import type {
  NotificationChannel,
  NotificationChannelCreateInput,
  NotificationChannelUpdateInput,
} from "../api/notification-channels";
import { feishuBotWebhookPattern } from "../constants";
import type { NotificationFormState } from "../types";
import { notificationEventsFromForm, toNotificationFormState } from "../utils";

/** 新建或编辑通知通道。编辑时 Webhook 和密钥留空表示沿用已保存的值，界面只显示地址末 6 位。 */
export function NotificationChannelFormDrawer({
  channel,
  onClose,
  onSubmit,
}: {
  /** undefined 表示新建。 */
  channel?: NotificationChannel;
  onClose: () => void;
  onSubmit: (
    input: NotificationChannelCreateInput | NotificationChannelUpdateInput,
  ) => Promise<void>;
}) {
  const isEditing = Boolean(channel);
  const [submitError, setSubmitError] = useState("");
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<NotificationFormState>({
    defaultValues: toNotificationFormState(channel ?? null),
  });

  const submit = handleSubmit(async (form) => {
    const events = notificationEventsFromForm(form);
    if (events.length === 0) {
      setSubmitError("至少订阅一个事件");
      return;
    }
    const name = form.name.trim();
    const webhookUrl = form.webhookUrl.trim();
    const secret = form.secret.trim();
    setSubmitError("");
    try {
      if (isEditing) {
        await onSubmit({ enabled: form.enabled, events, name, secret, webhookUrl });
      } else {
        await onSubmit({
          enabled: form.enabled,
          events,
          name,
          secret,
          type: "feishu_bot",
          webhookUrl,
        });
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "保存失败，请稍后重试");
    }
  });

  return (
    <Drawer
      isOpen
      onClose={onClose}
      labelledBy="notification-channel-form-title"
      describedBy="notification-channel-form-description"
      className="max-w-lg"
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
        <DrawerHeader
          onClose={onClose}
          title={isEditing ? "编辑通知通道" : "新建通知通道"}
          titleId="notification-channel-form-title"
          descriptionId="notification-channel-form-description"
          description="发布健康出现问题时，把消息发到飞书群。Webhook 地址只会保存在服务端，保存后不再显示。"
        />
        <DrawerBody className="space-y-5">
          <Field
            label="名称"
            htmlFor="notification-channel-name"
            required
            error={errors.name?.message}
          >
            <Input
              id="notification-channel-name"
              placeholder="例如 小米汽车发布群"
              {...register("name", {
                validate: (value) => value.trim() !== "" || "请填写名称",
              })}
            />
          </Field>

          <Field
            label="飞书群机器人 Webhook"
            htmlFor="notification-channel-webhook"
            required={!isEditing}
            hint={
              isEditing
                ? `当前地址末 6 位：${channel?.webhookPreview}。留空沿用已保存的地址。`
                : "在飞书群设置里添加自定义机器人，复制 Webhook 地址。"
            }
            error={errors.webhookUrl?.message}
          >
            <Input
              id="notification-channel-webhook"
              className="font-mono"
              placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..."
              {...register("webhookUrl", {
                validate: (value) => {
                  const trimmed = value.trim();
                  if (trimmed === "") {
                    return isEditing || "请填写 Webhook 地址";
                  }
                  return (
                    feishuBotWebhookPattern.test(trimmed) ||
                    "地址必须是飞书群自定义机器人的 Webhook"
                  );
                },
              })}
            />
          </Field>

          <Field
            label="签名密钥"
            htmlFor="notification-channel-secret"
            hint={
              channel?.hasSecret
                ? "已保存签名密钥。留空沿用，不支持清空。"
                : "机器人开启了签名校验时填写，否则留空。"
            }
            error={errors.secret?.message}
          >
            <Input
              id="notification-channel-secret"
              type="password"
              autoComplete="off"
              {...register("secret", {
                maxLength: { value: 128, message: "签名密钥最长 128 个字符" },
              })}
            />
          </Field>

          <fieldset className="space-y-2.5">
            <legend className="font-medium text-muted-foreground text-xs">订阅的事件</legend>
            <div className="flex items-start gap-2.5 text-sm">
              <Controller
                control={control}
                name="unhealthy"
                render={({ field }) => (
                  <Checkbox
                    id="notification-event-unhealthy"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    className="mt-0.5"
                  />
                )}
              />
              <label htmlFor="notification-event-unhealthy">
                <span className="block text-foreground">发布启动失败率不健康</span>
                <span className="block text-muted-foreground text-xs">
                  健康判定从正常变为不健康时通知一次。
                </span>
              </label>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Controller
                control={control}
                name="autoDeactivated"
                render={({ field }) => (
                  <Checkbox
                    id="notification-event-auto-deactivated"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    className="mt-0.5"
                  />
                )}
              />
              <label htmlFor="notification-event-auto-deactivated">
                <span className="block text-foreground">比例灰度已自动停用</span>
                <span className="block text-muted-foreground text-xs">
                  灰度因不健康被系统自动停用时通知。
                </span>
              </label>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Controller
                control={control}
                name="roleRequest"
                render={({ field }) => (
                  <Checkbox
                    id="notification-event-role-request"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    className="mt-0.5"
                  />
                )}
              />
              <label htmlFor="notification-event-role-request">
                <span className="block text-foreground">有人申请这个应用的角色</span>
                <span className="block text-muted-foreground text-xs">
                  提交应用级角色申请时通知，@ 应用负责人去审批。
                </span>
              </label>
            </div>
          </fieldset>

          <div className="flex items-center gap-2.5 text-sm">
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <Checkbox
                  id="notification-channel-enabled"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
              )}
            />
            <label htmlFor="notification-channel-enabled" className="text-foreground">
              启用通知
            </label>
          </div>

          {submitError ? <p className="text-destructive text-sm">{submitError}</p> : null}
        </DrawerBody>
        <DrawerFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            取消
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "保存中…" : "保存"}
          </Button>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
