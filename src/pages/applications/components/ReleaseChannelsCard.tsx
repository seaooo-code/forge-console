import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  createReleaseChannel,
  deleteReleaseChannel,
  fetchReleaseChannels,
  type ReleaseChannel,
  releaseChannelsQueryKey,
  updateReleaseChannel,
} from "@/api/release-channels";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { showToast } from "@/store/use-toast-store";

import { channelCodePattern } from "../constants";
import type { ReleaseChannelFormState } from "../types";

type OpenDialog = { channel?: ReleaseChannel; kind: "delete" | "form" } | null;

export function ReleaseChannelsCard({
  applicationSlug,
  canManage,
}: {
  applicationSlug: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const queryKey = releaseChannelsQueryKey(applicationSlug);
  const { data: channels, error } = useQuery({
    queryFn: () => fetchReleaseChannels(applicationSlug),
    queryKey,
  });
  const [dialog, setDialog] = useState<OpenDialog>(null);

  return (
    <SectionCard
      actions={
        canManage ? (
          <Button onClick={() => setDialog({ kind: "form" })} type="button" variant="outline">
            <Plus />
            新建渠道
          </Button>
        ) : null
      }
      title="发布渠道"
    >
      <p className="m-0 mb-3 text-muted-foreground text-sm">
        单独打包的 App，比如内测包，可以只拿某个渠道的版本。渠道里没有的模块，仍拿默认版本。
      </p>
      {error ? <Alert variant="danger">{error.message}</Alert> : null}
      {channels?.length === 0 ? (
        <p className="m-0 text-sm">还没有渠道，所有 App 都拿默认版本。</p>
      ) : null}
      {channels?.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {channels.map((channel) => (
            <li
              className="flex items-center gap-1 rounded-xl bg-background py-2 pr-1.5 pl-3.5 text-sm"
              key={channel.code}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="break-words font-medium">{channel.name}</span>
                  <code className="font-mono text-muted-foreground text-xs">{channel.code}</code>
                </div>
                <p className="m-0 break-words text-muted-foreground text-xs">
                  {channel.description || "没有说明"}，
                  {channel.activeReleases
                    ? `${channel.activeReleases} 个生效中的发布`
                    : "没有生效中的发布"}
                </p>
              </div>
              {canManage ? (
                <>
                  <Button
                    aria-label={`编辑渠道 ${channel.name}`}
                    onClick={() => setDialog({ channel, kind: "form" })}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Pencil />
                  </Button>
                  <Button
                    aria-label={`删除渠道 ${channel.name}`}
                    onClick={() => setDialog({ channel, kind: "delete" })}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 />
                  </Button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {dialog?.kind === "form" ? (
        <ReleaseChannelDialog
          channel={dialog.channel}
          existingCodes={channels?.map((channel) => channel.code) ?? []}
          onClose={() => setDialog(null)}
          onSubmit={async ({ code, description, name }) => {
            const input = { description: description.trim(), name: name.trim() };
            await (dialog.channel
              ? updateReleaseChannel(applicationSlug, dialog.channel.code, input)
              : createReleaseChannel(applicationSlug, { ...input, code: code.trim() }));
            await queryClient.invalidateQueries({ queryKey });
            setDialog(null);
            showToast(`渠道 ${input.name} 已保存`);
          }}
        />
      ) : null}
      {dialog?.kind === "delete" && dialog.channel ? (
        <DeleteDialog
          blockedReason={
            dialog.channel.activeReleases
              ? `它还有 ${dialog.channel.activeReleases} 个生效中的发布，要先停用这些发布。`
              : undefined
          }
          description="使用这个渠道的 App 会改拿默认版本，历史发布记录会保留。"
          name={`渠道 ${dialog.channel.name}`}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteReleaseChannel(applicationSlug, dialog.channel?.code ?? "");
            await queryClient.invalidateQueries({ queryKey });
            setDialog(null);
            showToast("渠道已删除");
          }}
        />
      ) : null}
    </SectionCard>
  );
}

function ReleaseChannelDialog({
  channel,
  existingCodes,
  onClose,
  onSubmit,
}: {
  channel?: ReleaseChannel;
  existingCodes: string[];
  onClose: () => void;
  onSubmit: (form: ReleaseChannelFormState) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<ReleaseChannelFormState>({
    defaultValues: {
      code: channel?.code ?? "",
      description: channel?.description ?? "",
      name: channel?.name ?? "",
    },
  });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="release-channel-title"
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
          title={channel ? `编辑渠道 ${channel.name}` : "新建渠道"}
          titleId="release-channel-title"
        />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.code?.message}
            hint={channel ? "建好后不能改" : "要和 App 打包时写入的一致，建好后不能改"}
            htmlFor="release-channel-code"
            label="渠道标识"
          >
            <Input
              aria-invalid={errors.code ? true : undefined}
              className="font-mono read-only:text-muted-foreground"
              id="release-channel-code"
              placeholder="例如：beta"
              readOnly={Boolean(channel)}
              {...register("code", {
                validate: (value) => {
                  const code = value.trim();
                  if (channel) return true;
                  if (!code) return "请填写渠道标识";
                  if (existingCodes.includes(code)) return "这个标识已经用过了，请换一个";
                  return (
                    channelCodePattern.test(code) ||
                    "要以小写字母开头，只能用小写字母、数字和连字符，最多 32 个字符"
                  );
                },
              })}
            />
          </Field>
          <Field error={errors.name?.message} htmlFor="release-channel-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="release-channel-name"
              placeholder="例如：内测"
              {...register("name", {
                maxLength: { message: "名称最多 50 个字符", value: 50 },
                validate: (value) => Boolean(value.trim()) || "请填写名称",
              })}
            />
          </Field>
          <Field
            error={errors.description?.message}
            htmlFor="release-channel-description"
            label="说明（选填）"
          >
            <Input
              aria-invalid={errors.description ? true : undefined}
              id="release-channel-description"
              placeholder="给谁用的"
              {...register("description", {
                maxLength: { message: "说明最多 200 个字符", value: 200 },
              })}
            />
          </Field>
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
