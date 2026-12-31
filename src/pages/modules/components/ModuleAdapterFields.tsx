import { useMutation } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { Controller, useFormContext } from "react-hook-form";

import { BuildAdapterAPIError, previewBuildAdapter } from "@/api/build-adapters";
import { BuildAdapterRenderResult } from "@/components/common/BuildAdapterRenderResult";
import { Field } from "@/components/common/Field";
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
import { hasControlCharacter } from "@/utils";

import type { BuildAdapter, ModuleFormState, ModuleRecord } from "../types";
import { pickAdapterParams } from "../utils";

/** 选用构建适配器并填写它的参数，可以先预览生成的构建文件。 */
export function ModuleAdapterFields({
  adapters,
  adaptersError,
  module,
}: {
  adapters: BuildAdapter[] | undefined;
  adaptersError: Error | null;
  module: ModuleRecord | undefined;
}) {
  const {
    control,
    formState: { errors },
    getValues,
    register,
    watch,
  } = useFormContext<ModuleFormState>();
  const currentAdapterId = module?.buildConfig.buildAdapterId ?? "";
  // 停用的适配器只在模块正在用它时出现，便于继续保存。
  const options = (adapters ?? []).filter(
    (item) => item.status === "active" || item.id === currentAdapterId,
  );
  const selectedId = watch("buildAdapterId");
  const selected = options.find((item) => item.id === selectedId);
  const preview = useMutation({
    mutationFn: (adapter: BuildAdapter) =>
      previewBuildAdapter(adapter.id, {
        moduleId: module?.id,
        params: pickAdapterParams(getValues("buildAdapterParams"), adapter),
      }),
  });

  if (adaptersError) {
    return (
      <Alert variant="warning">
        {adaptersError instanceof BuildAdapterAPIError && adaptersError.status === 403
          ? "只有平台管理员和应用负责人能选用适配器。"
          : `适配器没有加载出来：${adaptersError.message}。`}
        {currentAdapterId
          ? `现在用的是 ${module?.buildConfig.buildAdapterName || currentAdapterId}，保存时不会变。`
          : "请先换一种构建方式。"}
      </Alert>
    );
  }

  return (
    <>
      <Field
        error={errors.buildAdapterId?.message}
        hint={selected?.description || "用平台准备好的构建步骤，仓库里不用放 Dockerfile"}
        htmlFor="module-adapter"
        label="适配器"
      >
        <Controller
          control={control}
          name="buildAdapterId"
          rules={{ required: "请选择适配器" }}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value}>
              <SelectTrigger
                aria-invalid={errors.buildAdapterId ? true : undefined}
                className="w-full"
                id="module-adapter"
                ref={field.ref}
              >
                <SelectValue placeholder="选择适配器" />
              </SelectTrigger>
              <SelectContent emptyText="还没有启用的适配器">
                {options.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                    {item.status === "active" ? `，第 ${item.version} 版` : "（已停用）"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>
      {selected?.status === "disabled" ? (
        <Alert variant="warning">
          这个适配器已经停用。模块可以继续保存，但要启用它或换一个，才能开始新的构建。
        </Alert>
      ) : null}
      {selected?.parameters.map((parameter) => {
        const error = errors.buildAdapterParams?.[parameter.key]?.message;
        const isRequired = parameter.required && !parameter.default;
        const label = parameter.label || parameter.key;
        return (
          <Field
            error={error}
            hint={parameter.description}
            htmlFor={`module-param-${parameter.key}`}
            key={parameter.key}
            label={isRequired ? label : `${label}（选填）`}
          >
            <Input
              aria-invalid={error ? true : undefined}
              className="font-mono"
              id={`module-param-${parameter.key}`}
              placeholder={parameter.default ? `不填就用 ${parameter.default}` : ""}
              {...register(`buildAdapterParams.${parameter.key}`, {
                validate: (value: string | undefined) =>
                  hasControlCharacter(value ?? "")
                    ? "不能包含换行或控制字符"
                    : isRequired && !value?.trim()
                      ? `请填写${label}`
                      : true,
              })}
            />
          </Field>
        );
      })}
      {selected ? (
        <div className="space-y-1.5">
          <Button
            loading={preview.isPending}
            onClick={() => preview.mutate(selected)}
            type="button"
            variant="outline"
          >
            {preview.isPending ? null : <Eye />}
            预览构建文件
          </Button>
          <p className="m-0 text-muted-foreground text-xs">
            参数里不要放密钥，密钥请加到构建变量里。
          </p>
        </div>
      ) : null}
      <Modal
        className="max-w-3xl"
        isOpen={preview.isSuccess || preview.isError}
        labelledBy="module-adapter-preview-title"
        onClose={() => preview.reset()}
      >
        <ModalHeader
          description={
            module
              ? "按现在填写的参数生成，只是预览，不会开始构建。"
              : "模块还没有创建，先用示例信息生成，不会开始构建。"
          }
          title="预览构建文件"
          titleId="module-adapter-preview-title"
        />
        {preview.data ? (
          <div className="mt-4">
            <BuildAdapterRenderResult result={preview.data} />
          </div>
        ) : null}
        {preview.error ? (
          <Alert className="mt-4" variant="danger">
            {preview.error.message}
          </Alert>
        ) : null}
        <ModalFooter>
          <Button onClick={() => preview.reset()} type="button" variant="outline">
            关闭
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}
