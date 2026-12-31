import type { UseQueryResult } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { Controller, type UseFormReturn } from "react-hook-form";

import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/api/modules";
import { BuildAdapterRenderResult } from "@/components/common/BuildAdapterRenderResult";
import { Field } from "@/components/common/Field";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type {
  BuildAdapterParameter,
  BuildAdapterPreviewFormState,
  BuildAdapterRenderPreview,
} from "../types";

const sampleModule = "sample";

/** 用某个模块试着生成一次 Dockerfile，不会真的构建。没保存的修改也会算进去。 */
export function BuildAdapterPreviewTab({
  form,
  isPending,
  parameters,
  query,
}: {
  form: UseFormReturn<BuildAdapterPreviewFormState>;
  isPending: boolean;
  parameters: BuildAdapterParameter[];
  query: UseQueryResult<BuildAdapterRenderPreview>;
}) {
  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchAllModulesSnapshot(),
    queryKey: modulesAllQueryKey(),
  });

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[1fr_2fr] lg:gap-4">
      <SectionCard description="不会真的构建，没保存的修改也会算进去。" title="用什么来试">
        <div className="space-y-5">
          <Field
            hint={
              form.watch("moduleId")
                ? "用它的名称、分支和自动构建的环境"
                : "模块 sample-module，环境 test，分支 main"
            }
            htmlFor="build-adapter-preview-module"
            label="模块"
          >
            <Controller
              control={form.control}
              name="moduleId"
              render={({ field }) => (
                <Select
                  onValueChange={(value) => field.onChange(value === sampleModule ? "" : value)}
                  value={field.value || sampleModule}
                >
                  <SelectTrigger className="w-full" id="build-adapter-preview-module">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={sampleModule}>示例模块</SelectItem>
                    {moduleSnapshot?.modules.map((module) => (
                      <SelectItem key={module.id} value={module.id}>
                        {module.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {parameters.map((parameter) => (
            <Field
              hint={parameter.default ? undefined : parameter.required ? "必填" : undefined}
              htmlFor={`build-adapter-preview-${parameter.key}`}
              key={parameter.key}
              label={parameter.label || parameter.key}
            >
              <Input
                className="font-mono"
                id={`build-adapter-preview-${parameter.key}`}
                placeholder={parameter.default}
                {...form.register(`params.${parameter.key}`)}
              />
            </Field>
          ))}
        </div>
      </SectionCard>
      <SectionCard
        actions={
          isPending ? (
            <span className="flex items-center gap-1.5 text-muted-foreground text-sm">
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin motion-reduce:animate-none"
              />
              正在生成
            </span>
          ) : null
        }
        title="结果"
      >
        {query.error ? (
          <Alert variant="danger">{query.error.message}</Alert>
        ) : query.data ? (
          <BuildAdapterRenderResult result={query.data} />
        ) : (
          <div className="h-60 animate-pulse rounded-xl bg-background" />
        )}
      </SectionCard>
    </div>
  );
}
