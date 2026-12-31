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
import { Textarea } from "@/components/ui/textarea";
import type { RuntimeEnvironment } from "@/pages/environments";

import type { BuildVariableFormState, ModuleBuildVariable } from "../types";
import { parseBuildVariablesText } from "../utils";
import { VariableEnvironmentSelect } from "./VariableEnvironmentSelect";

type BuildVariablesPasteDialogProps = {
  environments: RuntimeEnvironment[];
  existingVariables: Pick<ModuleBuildVariable, "environmentCode" | "key">[];
  onClose: () => void;
  /** 全部保存成功后调用。 */
  onDone: (count: number) => void;
  /** 逐个保存一个变量；抛错时记下原因，继续保存其余变量。 */
  onSave: (variable: BuildVariableFormState) => Promise<void>;
};

/** 批量粘贴变量：每行一个 KEY=VALUE，同一环境里的同名变量会被覆盖，保存前在预览里标出。 */
export function BuildVariablesPasteDialog({
  environments,
  existingVariables,
  onClose,
  onDone,
  onSave,
}: BuildVariablesPasteDialogProps) {
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    watch,
  } = useForm({ defaultValues: { environmentCode: "", isSecret: false, text: "" } });
  const [failures, setFailures] = useState<string[]>([]);
  const { variables } = parseBuildVariablesText(watch("text"));
  const environmentCode = watch("environmentCode");
  const overwritten = new Set(
    existingVariables
      .filter((item) => item.environmentCode === environmentCode)
      .map((item) => item.key),
  );

  return (
    <FormDialog
      describedBy="build-variables-paste-description"
      isOpen
      labelledBy="build-variables-paste-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          const failed: string[] = [];
          for (const { key, value } of variables) {
            try {
              await onSave({
                environmentCode: form.environmentCode,
                isSecret: form.isSecret,
                key,
                value,
              });
            } catch (error) {
              failed.push(`${key}：${error instanceof Error ? error.message : "保存失败"}`);
            }
          }
          setFailures(failed);
          if (!failed.length) onDone(variables.length);
        })}
      >
        <FormDialogHeader
          description="每行一个 KEY=VALUE，# 开头的行会忽略。"
          descriptionId="build-variables-paste-description"
          title="批量粘贴变量"
          titleId="build-variables-paste-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.text?.message} htmlFor="build-variables-text" label="内容">
            <Textarea
              aria-invalid={errors.text ? true : undefined}
              className="min-h-36 font-mono"
              id="build-variables-text"
              placeholder={"API_BASE_URL=https://example.com\nPLATFORMS=android,ios"}
              {...register("text", {
                validate: (value) => {
                  const result = parseBuildVariablesText(value);
                  if (result.invalid.length) {
                    return result.invalid
                      .map((item) => `第 ${item.line} 行：${item.reason}`)
                      .join("；");
                  }
                  return result.variables.length > 0 || "请粘贴至少一个变量";
                },
              })}
            />
          </Field>
          <Field htmlFor="build-variables-environment" label="用在哪个环境">
            <Controller
              control={control}
              name="environmentCode"
              render={({ field }) => (
                <VariableEnvironmentSelect
                  environments={environments}
                  id="build-variables-environment"
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
            />
          </Field>
          <Controller
            control={control}
            name="isSecret"
            render={({ field }) => (
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3 text-sm lg:min-h-0"
                htmlFor="build-variables-secret"
              >
                <Checkbox
                  checked={field.value}
                  id="build-variables-secret"
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                全部作为密钥保存
              </label>
            )}
          />
          {variables.length ? (
            <div>
              <p className="m-0 mb-1.5 text-sm">
                会保存 {variables.length} 个变量
                {variables.some((item) => overwritten.has(item.key))
                  ? "，标着“覆盖”的会换掉原来的值"
                  : ""}
              </p>
              <ul className="m-0 max-h-44 list-none space-y-1 overflow-y-auto p-0">
                {variables.map((item) => (
                  <li
                    className="flex min-h-9 items-center gap-2 rounded-xl bg-card px-3.5 text-sm"
                    key={item.key}
                  >
                    <span className="max-w-3/5 truncate font-mono">{item.key}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">
                      {item.value}
                    </span>
                    {overwritten.has(item.key) ? (
                      <span className="shrink-0 font-medium text-xs">覆盖</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {failures.length ? (
            <Alert variant="danger">
              这些变量没有保存成功，其余的已经保存：
              {failures.map((failure) => (
                <span className="block" key={failure}>
                  {failure}
                </span>
              ))}
            </Alert>
          ) : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {variables.length > 1 ? `保存 ${variables.length} 个变量` : "保存"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
