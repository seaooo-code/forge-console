import { useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { RuntimeEnvironment } from "@/pages/environments";

import {
  buildVariableKeyPattern,
  defaultBuildVariableForm,
  reservedBuildVariablePrefix,
} from "../constants";
import type { BuildVariableFormState, ModuleBuildVariable } from "../types";
import { VariableEnvironmentSelect } from "./VariableEnvironmentSelect";

type BuildVariableDialogProps = {
  environments: RuntimeEnvironment[];
  /** 用来提示同一环境里的同名变量，只用到 key 和 environmentCode。 */
  existingVariables: Pick<ModuleBuildVariable, "environmentCode" | "key">[];
  onClose: () => void;
  /** 传 null 表示编辑密钥时没有填新值，不用请求后端。抛错时错误显示在弹窗里。 */
  onSubmit: (form: BuildVariableFormState | null) => Promise<void>;
  /** 编辑时传入。key 和环境一起确定一个变量，编辑时不能改。 */
  variable?: ModuleBuildVariable;
};

export function BuildVariableDialog({
  environments,
  existingVariables,
  onClose,
  onSubmit,
  variable,
}: BuildVariableDialogProps) {
  const isEditingSecret = variable?.isSecret ?? false;
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    watch,
  } = useForm<BuildVariableFormState>({
    defaultValues: variable
      ? {
          environmentCode: variable.environmentCode,
          isSecret: variable.isSecret,
          key: variable.key,
          value: variable.isSecret ? "" : variable.value,
        }
      : defaultBuildVariableForm,
  });
  const [submitError, setSubmitError] = useState("");
  const isSecret = watch("isSecret");
  const keepsSecret = isEditingSecret && isSecret;

  return (
    <FormDialog
      describedBy="build-variable-description"
      isOpen
      labelledBy="build-variable-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          setSubmitError("");
          try {
            // 后端没有“密钥留空表示不修改”，没填新值时直接不提交。
            await onSubmit(
              keepsSecret && form.value === "" ? null : { ...form, key: form.key.trim() },
            );
          } catch (error) {
            setSubmitError(error instanceof Error ? error.message : "没有保存成功，请重试");
          }
        })}
      >
        <FormDialogHeader
          description="构建时传进去。同名时，指定环境的值优先于全部环境的值。"
          descriptionId="build-variable-description"
          title={variable ? "编辑变量" : "新增变量"}
          titleId="build-variable-title"
        />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.key?.message}
            hint={variable ? "名称和环境建好后不能改" : undefined}
            htmlFor="build-variable-key"
            label="名称"
          >
            <Input
              aria-invalid={errors.key ? true : undefined}
              className="font-mono read-only:text-muted-foreground"
              id="build-variable-key"
              placeholder="例如：API_BASE_URL"
              readOnly={Boolean(variable)}
              {...register("key", {
                validate: (value, form) => {
                  const key = value.trim();
                  if (!buildVariableKeyPattern.test(key)) {
                    return "以大写字母开头，只能用大写字母、数字和下划线，最长 64 个字";
                  }
                  if (key.startsWith(reservedBuildVariablePrefix)) {
                    return `${reservedBuildVariablePrefix} 开头的名称留给平台使用`;
                  }
                  return (
                    Boolean(variable) ||
                    !existingVariables.some(
                      (item) => item.key === key && item.environmentCode === form.environmentCode,
                    ) ||
                    "这个环境里已经有同名变量，请直接编辑它"
                  );
                },
              })}
            />
          </Field>
          <Field htmlFor="build-variable-environment" label="用在哪个环境">
            <Controller
              control={control}
              name="environmentCode"
              render={({ field }) => (
                <VariableEnvironmentSelect
                  disabled={Boolean(variable)}
                  environments={environments}
                  id="build-variable-environment"
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
            />
          </Field>
          <Field
            error={errors.value?.message}
            hint={keepsSecret ? "不填就沿用原来的密钥" : undefined}
            htmlFor="build-variable-value"
            label="值"
          >
            <Input
              aria-invalid={errors.value ? true : undefined}
              autoComplete="new-password"
              className="font-mono"
              id="build-variable-value"
              type={isSecret ? "password" : "text"}
              {...register("value", {
                validate: (value, form) => {
                  if (value.length > 32 * 1024) return "值不能超过 32 KB";
                  if (form.isSecret && !value && !isEditingSecret) return "请填写密钥";
                  if (!form.isSecret && !value && isEditingSecret) {
                    return "改成普通变量要重新填写，原来的密钥读不出来";
                  }
                  return true;
                },
              })}
            />
          </Field>
          <Controller
            control={control}
            name="isSecret"
            render={({ field }) => (
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3 text-sm lg:min-h-0"
                htmlFor="build-variable-secret"
              >
                <Checkbox
                  checked={field.value}
                  id="build-variable-secret"
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <span>
                  这是密钥
                  <span className="block text-muted-foreground text-xs">
                    保存后不再显示，日志里也会隐藏
                  </span>
                </span>
              </label>
            )}
          />
          {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            保存
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
