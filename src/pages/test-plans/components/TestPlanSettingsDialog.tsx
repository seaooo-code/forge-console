import { Controller, useForm } from "react-hook-form";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTime } from "@/utils";

import type { TestPlanRecord } from "../api";
import { testPlanTtlDayOptions } from "../constants";
import type { TestPlanSettingsFormState } from "../types";
import { validateTestPlanLink } from "../utils";

type TestPlanSettingsDialogProps = {
  error: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (form: TestPlanSettingsFormState) => void;
  plan: TestPlanRecord;
};

const keepExpiry = "keep";

/** 修改名称、链接，以及把有效期改为从现在起若干天（最长 30 天）。 */
export function TestPlanSettingsDialog({
  error,
  isPending,
  onClose,
  onSubmit,
  plan,
}: TestPlanSettingsDialogProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<TestPlanSettingsFormState>({
    defaultValues: { link: plan.link, name: plan.name, ttlDays: keepExpiry },
  });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="test-plan-settings-title"
      onClose={isPending ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) =>
          onSubmit({ ...form, ttlDays: form.ttlDays === keepExpiry ? "" : form.ttlDays }),
        )}
      >
        <FormDialogHeader title="编辑提测单" titleId="test-plan-settings-title" />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="test-plan-settings-name" label="测什么">
            <Input
              aria-invalid={Boolean(errors.name)}
              id="test-plan-settings-name"
              maxLength={100}
              {...register("name", { validate: (value) => (value.trim() ? true : "填一下名称") })}
            />
          </Field>
          <Field
            error={errors.link?.message}
            htmlFor="test-plan-settings-link"
            label="需求链接（选填）"
          >
            <Input
              aria-invalid={Boolean(errors.link)}
              id="test-plan-settings-link"
              inputMode="url"
              placeholder="https://"
              {...register("link", { validate: validateTestPlanLink })}
            />
          </Field>
          <Field htmlFor="test-plan-settings-ttl" label="到期时间">
            <Controller
              control={control}
              name="ttlDays"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger className="w-full" id="test-plan-settings-ttl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={keepExpiry}>不改，{formatTime(plan.expiresAt)}</SelectItem>
                    {testPlanTtlDayOptions.map((days) => (
                      <SelectItem key={days} value={days}>
                        从现在起 {days} 天
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {error ? <Alert variant="danger">{error}</Alert> : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isPending} />
          <Button loading={isPending} type="submit">
            保存
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
