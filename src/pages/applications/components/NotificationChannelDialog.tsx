import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { CheckField } from "@/components/common/CheckField";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { NotificationChannel } from "../api/notification-channels";
import { feishuBotWebhookPattern, notificationEvents } from "../constants";
import type { NotificationFormState } from "../types";
import { toNotificationFormState } from "../utils";

/** 新建或编辑通知。编辑时地址和密钥留空表示不改，界面只显示地址末尾。 */
export function NotificationChannelDialog({
  channel,
  onClose,
  onSubmit,
}: {
  channel?: NotificationChannel;
  onClose: () => void;
  onSubmit: (form: NotificationFormState) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<NotificationFormState>({ defaultValues: toNotificationFormState(channel) });

  return (
    <FormDialog
      className="max-w-md"
      describedBy="notification-channel-description"
      isOpen
      labelledBy="notification-channel-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          setSubmitError("");
          try {
            await onSubmit(form);
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
          }
        })}
      >
        <FormDialogHeader
          description="发到飞书群，先在群设置里添加自定义机器人"
          descriptionId="notification-channel-description"
          title={channel ? `编辑 ${channel.name}` : "新建通知"}
          titleId="notification-channel-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="notification-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="notification-name"
              placeholder="例如：商城发布群"
              {...register("name", { validate: (value) => Boolean(value.trim()) || "请填写名称" })}
            />
          </Field>
          <Field
            error={errors.webhookUrl?.message}
            hint={
              channel
                ? `现在的地址末尾是 ${channel.webhookPreview}，不填就不改`
                : "机器人设置里的 Webhook 地址，保存后不再显示"
            }
            htmlFor="notification-webhook"
            label={channel ? "机器人地址（选填）" : "机器人地址"}
          >
            <Input
              aria-invalid={errors.webhookUrl ? true : undefined}
              autoComplete="off"
              id="notification-webhook"
              placeholder="https://open.feishu.cn/…"
              {...register("webhookUrl", {
                validate: (value) => {
                  const url = value.trim();
                  if (!url) return channel ? true : "请填写机器人地址";
                  return feishuBotWebhookPattern.test(url) || "要填飞书群自定义机器人的地址";
                },
              })}
            />
          </Field>
          <Field
            hint={
              channel?.hasSecret
                ? "已保存密钥，不填就不改"
                : "机器人开了签名校验才需要填，保存后不再显示"
            }
            htmlFor="notification-secret"
            label="签名密钥（选填）"
          >
            <Input
              autoComplete="new-password"
              id="notification-secret"
              type="password"
              {...register("secret")}
            />
          </Field>
          <Controller
            control={control}
            name="events"
            render={({ field, fieldState }) => (
              <fieldset className="min-w-0 border-0 p-0">
                <legend className="mb-1.5 p-0 font-medium text-sm">什么时候通知</legend>
                <div className="grid gap-2">
                  {notificationEvents.map((event) => (
                    <CheckField
                      checked={field.value.includes(event.id)}
                      hint={event.hint}
                      id={`notification-event-${event.id}`}
                      key={event.id}
                      label={event.label}
                      onChange={(checked) =>
                        field.onChange(
                          checked
                            ? [...field.value, event.id]
                            : field.value.filter((id) => id !== event.id),
                        )
                      }
                    />
                  ))}
                </div>
                {fieldState.error ? (
                  <p className="mt-1.5 mb-0 text-destructive text-xs">{fieldState.error.message}</p>
                ) : null}
              </fieldset>
            )}
            rules={{ validate: (value) => value.length > 0 || "至少选一种" }}
          />
          <Controller
            control={control}
            name="enabled"
            render={({ field }) => (
              <CheckField
                checked={field.value}
                id="notification-enabled"
                label="启用这个通知"
                onChange={field.onChange}
              />
            )}
          />
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {channel ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
