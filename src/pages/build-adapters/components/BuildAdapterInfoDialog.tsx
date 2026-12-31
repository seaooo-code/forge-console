import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import {
  buildAdaptersQueryKey,
  buildAdaptersRootQueryKey,
  createBuildAdapter,
  fetchBuildAdapters,
  updateBuildAdapter,
} from "../api/build-adapters-snapshot";
import {
  maxBuildAdapterDescriptionLength,
  maxBuildAdapterNameLength,
  starterDockerfileTemplate,
} from "../constants";
import type { BuildAdapter, BuildAdapterInfoFormState } from "../types";

const blankSource = "blank";

/** 新建适配器，或者改它的名称和说明。新建时从示例或已有的适配器开始改。 */
export function BuildAdapterInfoDialog({
  adapter,
  onClose,
  onSaved,
}: {
  adapter?: BuildAdapter;
  onClose: () => void;
  onSaved: (adapter: BuildAdapter) => void;
}) {
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState("");
  const { data: adapters = [] } = useQuery({
    enabled: !adapter,
    queryFn: () => fetchBuildAdapters(""),
    queryKey: buildAdaptersQueryKey(""),
  });
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<BuildAdapterInfoFormState>({
    defaultValues: {
      description: adapter?.description ?? "",
      name: adapter?.name ?? "",
      sourceId: blankSource,
    },
  });

  const submit = async (form: BuildAdapterInfoFormState) => {
    setSubmitError("");
    const info = { description: form.description.trim(), name: form.name.trim() };
    const source = adapters.find((item) => item.id === form.sourceId);
    try {
      const saved = await (adapter
        ? updateBuildAdapter(adapter.id, { ...info, expectedVersion: adapter.version })
        : createBuildAdapter({
            ...info,
            dockerfileTemplate: source?.dockerfileTemplate ?? starterDockerfileTemplate,
            files: source?.files ?? {},
            parameters: source?.parameters ?? [],
          }));
      await queryClient.invalidateQueries({ queryKey: buildAdaptersRootQueryKey });
      onSaved(saved);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
    }
  };

  return (
    <FormDialog
      isOpen
      labelledBy="build-adapter-info-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
        <FormDialogHeader
          title={adapter ? "改名称和说明" : "新建适配器"}
          titleId="build-adapter-info-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="build-adapter-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="build-adapter-name"
              placeholder="例如：RN Bundle 打包"
              {...register("name", {
                maxLength: {
                  message: `名称最多 ${maxBuildAdapterNameLength} 个字`,
                  value: maxBuildAdapterNameLength,
                },
                validate: (value) => Boolean(value.trim()) || "请填写名称",
              })}
            />
          </Field>
          <Field
            error={errors.description?.message}
            htmlFor="build-adapter-description"
            label="适合什么仓库（选填）"
          >
            <Textarea
              aria-invalid={errors.description ? true : undefined}
              id="build-adapter-description"
              placeholder="仓库类型、打包工具、注意事项"
              rows={2}
              {...register("description", {
                maxLength: {
                  message: `说明最多 ${maxBuildAdapterDescriptionLength} 个字`,
                  value: maxBuildAdapterDescriptionLength,
                },
              })}
            />
          </Field>
          {adapter ? null : (
            <Field
              hint="会复制一份步骤、参数和文件，改动不影响原来的"
              htmlFor="build-adapter-source"
              label="从哪一份开始改"
            >
              <Controller
                control={control}
                name="sourceId"
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger className="w-full" id="build-adapter-source">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={blankSource}>最简单的示例</SelectItem>
                      {adapters.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          )}
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {adapter ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
