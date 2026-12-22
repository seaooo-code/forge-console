import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/common/Drawer";
import { Field } from "@/components/common/Field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { emptySelectValue } from "../constants";
import type { BuildVariableFormState, ModuleBuildVariable } from "../types";
import { parseBuildVariablesText } from "../utils";

type PasteFormState = {
  text: string;
  environmentCode: string;
  isSecret: boolean;
};

type BuildVariablesPasteDialogProps = {
  environmentOptions: Array<{ label: string; value: string }>;
  existingVariables: Array<Pick<ModuleBuildVariable, "environmentCode" | "key">>;
  isOpen: boolean;
  onClose: () => void;
  /** 逐个保存一个变量；抛错时记录失败原因并继续保存其余变量。 */
  onSave: (variable: BuildVariableFormState) => Promise<void>;
  /** 全部处理完后调用，用于刷新列表。 */
  onDone: () => Promise<void>;
};

/**
 * 批量粘贴构建变量：粘贴 .env 格式的多行 KEY=VALUE，统一选择作用环境和是否为密钥。
 * 同一作用环境下已有的同名变量会被覆盖，提交前在预览里标出。
 */
export function BuildVariablesPasteDialog({
  environmentOptions,
  existingVariables,
  isOpen,
  onClose,
  onSave,
  onDone,
}: BuildVariablesPasteDialogProps) {
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<PasteFormState>({
    defaultValues: { environmentCode: "", isSecret: false, text: "" },
  });
  const [failures, setFailures] = useState<string[]>([]);
  const [text, environmentCode] = useWatch({ control, name: ["text", "environmentCode"] });
  const parsed = parseBuildVariablesText(text);
  const overwritten = new Set(
    existingVariables
      .filter((item) => item.environmentCode === environmentCode)
      .map((item) => item.key),
  );

  useEffect(() => {
    if (isOpen) {
      reset({ environmentCode: "", isSecret: false, text: "" });
      setFailures([]);
    }
  }, [isOpen, reset]);

  if (!isOpen) {
    return null;
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={isSubmitting ? undefined : onClose}
      labelledBy="build-variables-paste-title"
      className="max-w-lg"
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (form) => {
          const failed: string[] = [];
          for (const variable of parsed.variables) {
            try {
              await onSave({
                environmentCode: form.environmentCode,
                isSecret: form.isSecret,
                key: variable.key,
                value: variable.value,
              });
            } catch (cause) {
              failed.push(
                `${variable.key}：${cause instanceof Error ? cause.message : "保存失败"}`,
              );
            }
          }
          await onDone();
          setFailures(failed);
          if (failed.length === 0) {
            onClose();
          }
        })}
      >
        <DrawerHeader
          onClose={onClose}
          title="批量粘贴构建变量"
          titleId="build-variables-paste-title"
          description="粘贴 .env 格式的内容，每行一个 KEY=VALUE，# 开头的行会忽略。同一作用环境下的同名变量会被覆盖。"
        />
        <DrawerBody className="space-y-5">
          <Field
            label="变量"
            required
            htmlFor="build-variables-paste-text"
            error={errors.text?.message}
          >
            <Textarea
              id="build-variables-paste-text"
              className="min-h-40 font-mono"
              placeholder={"API_BASE_URL=https://example.com\nYRN_PLATFORMS=android,ios"}
              {...register("text", {
                validate: (value) => {
                  const result = parseBuildVariablesText(value);
                  if (result.invalid.length > 0) {
                    return result.invalid
                      .map((item) => `第 ${item.line} 行：${item.reason}`)
                      .join("；");
                  }
                  return result.variables.length > 0 ? true : "请至少粘贴一个变量";
                },
              })}
            />
          </Field>
          <Field label="作用环境">
            <Controller
              control={control}
              name="environmentCode"
              render={({ field }) => (
                <Select
                  value={field.value || emptySelectValue}
                  onValueChange={(value) => field.onChange(value === emptySelectValue ? "" : value)}
                >
                  <SelectTrigger className="w-full" aria-label="作用环境">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={emptySelectValue}>全部环境</SelectItem>
                    {environmentOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Controller
            control={control}
            name="isSecret"
            render={({ field }) => (
              <div className="flex items-start gap-2">
                <Checkbox
                  id="build-variables-paste-secret"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <label
                  htmlFor="build-variables-paste-secret"
                  className="cursor-pointer text-sm leading-5"
                >
                  <span className="text-foreground">全部作为密钥变量</span>
                  <span className="mt-0.5 block text-muted-foreground text-xs">
                    密钥变量只写不读，保存后界面不再显示值。
                  </span>
                </label>
              </div>
            )}
          />
          {parsed.variables.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">
                将保存 {parsed.variables.length} 个变量
                {parsed.variables.some((variable) => overwritten.has(variable.key))
                  ? "，标「覆盖」的会替换已有的值"
                  : ""}
              </span>
              <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                {parsed.variables.map((variable) => (
                  <div
                    key={variable.key}
                    className="flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-xs"
                  >
                    <span className="font-mono text-foreground">{variable.key}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">
                      {variable.value}
                    </span>
                    {overwritten.has(variable.key) ? (
                      <span className="shrink-0 rounded bg-warning/14 px-1.5 text-warning-foreground dark:text-warning">
                        覆盖
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {failures.length > 0 ? (
            <Alert variant="danger">
              <div className="space-y-1">
                <div>以下变量没有保存成功，其余已保存：</div>
                {failures.map((failure) => (
                  <div key={failure} className="font-mono text-xs">
                    {failure}
                  </div>
                ))}
              </div>
            </Alert>
          ) : null}
        </DrawerBody>
        <DrawerFooter>
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>
            取消
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {parsed.variables.length > 1 ? `保存 ${parsed.variables.length} 个变量` : "保存"}
          </Button>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
