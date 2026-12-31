import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { CopyableCode } from "@/components/common/CopyableCode";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { Modal, ModalFooter, ModalHeader } from "@/components/common/Modal";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { AccessTokenFormState } from "../types";

/** 令牌多久后到期，0 表示不会到期。 */
const durationOptions = [
  { days: 90, label: "90 天" },
  { days: 365, label: "1 年" },
  { days: 1095, label: "3 年" },
  { days: 0, label: "不会到期" },
];

export function CreateAccessTokenDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (form: AccessTokenFormState) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<AccessTokenFormState>({ defaultValues: { durationDays: 365, name: "" } });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="access-token-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          setSubmitError("");
          try {
            await onSubmit(form);
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有创建成功，请重试");
          }
        })}
      >
        <FormDialogHeader title="新建访问令牌" titleId="access-token-title" />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.name?.message}
            hint="建议每个 App 用一个，泄露时可以单独停用"
            htmlFor="access-token-name"
            label="给谁用"
          >
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="access-token-name"
              placeholder="例如：商城 App 正式包"
              {...register("name", {
                validate: (value) => Boolean(value.trim()) || "请写清楚给谁用",
              })}
            />
          </Field>
          <Field
            hint="到期后，还在用它的 App 会拿不到新版本"
            htmlFor="access-token-duration"
            label="多久后到期"
          >
            <Controller
              control={control}
              name="durationDays"
              render={({ field }) => (
                <Select
                  onValueChange={(value) => field.onChange(Number(value))}
                  value={String(field.value)}
                >
                  <SelectTrigger className="w-full" id="access-token-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {durationOptions.map((option) => (
                      <SelectItem key={option.days} value={String(option.days)}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            创建
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}

/** 令牌只显示这一次。点弹窗外面和按 Esc 都不会关掉，避免还没复制就没了。 */
export function CreatedAccessTokenDialog({
  name,
  onClose,
  token,
}: {
  name: string;
  onClose: () => void;
  token: string;
}) {
  return (
    <Modal
      describedBy="created-access-token-description"
      isOpen
      labelledBy="created-access-token-title"
    >
      <ModalHeader
        description="令牌只显示这一次，关掉后就看不到了，请现在复制保存。"
        descriptionId="created-access-token-description"
        title={`${name} 的令牌已创建`}
        titleId="created-access-token-title"
      />
      <CopyableCode className="mt-4 bg-card" label="令牌" value={token} />
      <ModalFooter>
        <Button onClick={onClose} type="button">
          我已经保存好了
        </Button>
      </ModalFooter>
    </Modal>
  );
}
