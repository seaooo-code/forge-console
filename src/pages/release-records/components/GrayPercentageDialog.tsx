import { Controller, useForm } from "react-hook-form";

import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { PercentageInput } from "@/components/common/PercentageInput";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** 调整比例灰度；转为全量有单独的按钮，这里最多到 99%。 */
export function GrayPercentageDialog({
  current,
  error,
  hasRollout,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  current: number;
  error: string;
  /** 有进行中的放量计划，手动调整会让它暂停。 */
  hasRollout: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (grayPercentage: number) => void;
}) {
  const { control, handleSubmit, watch } = useForm<{ grayPercentage: number }>({
    defaultValues: { grayPercentage: current },
  });
  const value = watch("grayPercentage");

  return (
    <FormDialog
      className="max-w-md"
      describedBy="gray-percentage-description"
      isOpen
      labelledBy="gray-percentage-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => onSubmit(form.grayPercentage))}
      >
        <FormDialogHeader
          description="按用户分流，调大比例时已经拿到新版本的用户不会变。"
          descriptionId="gray-percentage-description"
          title="调整灰度比例"
          titleId="gray-percentage-title"
        />
        <FormDialogBody className="space-y-4">
          <Field
            hint={
              value === 0
                ? "调到 0% 等于暂停，所有人都用线上全量。"
                : value < current
                  ? "调小比例后，一部分用户会回到线上全量。"
                  : undefined
            }
            htmlFor="gray-percentage"
            label={`现在是 ${current}%，调整到`}
          >
            <Controller
              control={control}
              name="grayPercentage"
              render={({ field }) => (
                <PercentageInput
                  id="gray-percentage"
                  max={99}
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
            />
          </Field>
          {hasRollout ? (
            <Alert variant="info">手动调整后，分阶段放量会暂停，之后可以再继续。</Alert>
          ) : null}
          {error ? <Alert variant="danger">{error}</Alert> : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isSubmitting} />
          <Button disabled={value === current} loading={isSubmitting} type="submit">
            调整到 {value}%
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
