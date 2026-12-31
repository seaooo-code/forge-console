import { Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { CheckField } from "@/components/common/CheckField";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { EntityCard, PageEmptyState } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasControlCharacter } from "@/utils";

import { emptyBuildAdapterParameter, maxBuildAdapterParameters } from "../constants";
import type { BuildAdapterParameter } from "../types";
import { validateBuildAdapterParameterKey } from "../utils";

type OpenDialog = { index: number; kind: "delete" | "form" } | null;

/** 模块选用适配器时要填的参数。改动先留在页面上，和步骤一起保存。 */
export function BuildAdapterParametersTab({
  isParameterUsed,
  onChange,
  parameters,
  readOnly,
}: {
  /** 步骤或文件里是否还在用这个参数。 */
  isParameterUsed: (key: string) => boolean;
  onChange: (parameters: BuildAdapterParameter[]) => void;
  parameters: BuildAdapterParameter[];
  readOnly: boolean;
}) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const target = dialog ? parameters[dialog.index] : undefined;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">
          模块选用这个适配器时，要填这些参数。参数不是密钥，不会隐藏。
        </p>
        {readOnly ? null : (
          <Button
            className="max-sm:w-full"
            disabled={parameters.length >= maxBuildAdapterParameters}
            onClick={() => setDialog({ index: parameters.length, kind: "form" })}
            type="button"
            variant="outline"
          >
            <Plus />
            添加参数
          </Button>
        )}
      </div>
      {parameters.length ? (
        <ul className="m-0 grid list-none gap-3 p-0">
          {parameters.map((parameter, index) => (
            <EntityCard
              actions={
                readOnly ? null : (
                  <>
                    <Button
                      aria-label={`编辑参数 ${parameter.key}`}
                      onClick={() => setDialog({ index, kind: "form" })}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      aria-label={`删除参数 ${parameter.key}`}
                      onClick={() => setDialog({ index, kind: "delete" })}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Trash2 />
                    </Button>
                  </>
                )
              }
              icon={SlidersHorizontal}
              key={parameter.key}
              status={
                <code className="font-mono text-muted-foreground text-sm">{parameter.key}</code>
              }
              sub={[
                parameter.required ? "必填" : "选填",
                parameter.default ? `默认 ${parameter.default}` : "没有默认值",
                parameter.description,
              ]
                .filter(Boolean)
                .join("，")}
              title={parameter.label || parameter.key}
            />
          ))}
        </ul>
      ) : (
        <PageEmptyState
          description="所有模块都用同一套步骤时，不需要参数。"
          icon={SlidersHorizontal}
          title="没有参数"
        />
      )}

      {dialog?.kind === "form" ? (
        <ParameterDialog
          existingKeys={parameters
            .filter((_, index) => index !== dialog.index)
            .map((parameter) => parameter.key)}
          onClose={() => setDialog(null)}
          onSubmit={(parameter) => {
            const next = [...parameters];
            next[dialog.index] = parameter;
            onChange(next);
            setDialog(null);
          }}
          parameter={target}
        />
      ) : null}
      {dialog?.kind === "delete" && target ? (
        <DeleteDialog
          blockedReason={
            isParameterUsed(target.key) ? "步骤或文件里还在用它，要先改掉那里的写法。" : undefined
          }
          description="保存后生效，模块里填过的值不再使用。"
          name={`参数 ${target.key}`}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            onChange(parameters.filter((_, index) => index !== dialog.index));
            setDialog(null);
          }}
        />
      ) : null}
    </>
  );
}

function ParameterDialog({
  existingKeys,
  onClose,
  onSubmit,
  parameter,
}: {
  existingKeys: string[];
  onClose: () => void;
  onSubmit: (parameter: BuildAdapterParameter) => void;
  parameter?: BuildAdapterParameter;
}) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<BuildAdapterParameter>({ defaultValues: parameter ?? emptyBuildAdapterParameter });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="build-adapter-parameter-title"
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) =>
          onSubmit({
            default: form.default.trim(),
            description: form.description.trim(),
            key: form.key.trim(),
            label: form.label.trim(),
            required: form.required,
          }),
        )}
      >
        <FormDialogHeader
          title={parameter ? `编辑参数 ${parameter.key}` : "添加参数"}
          titleId="build-adapter-parameter-title"
        />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.key?.message}
            hint="在步骤里写成 {{ .Params.名称 }}"
            htmlFor="build-adapter-parameter-key"
            label="名称"
          >
            <Input
              aria-invalid={errors.key ? true : undefined}
              className="font-mono"
              id="build-adapter-parameter-key"
              placeholder="例如：entry"
              {...register("key", {
                validate: (value) =>
                  existingKeys.includes(value.trim())
                    ? "这个名称已经用过了"
                    : validateBuildAdapterParameterKey(value),
              })}
            />
          </Field>
          <Field
            hint="登记模块的人会看到，不填就显示上面的名称"
            htmlFor="build-adapter-parameter-label"
            label="显示的名字（选填）"
          >
            <Input
              id="build-adapter-parameter-label"
              placeholder="例如：入口文件"
              {...register("label")}
            />
          </Field>
          <Field htmlFor="build-adapter-parameter-description" label="怎么填（选填）">
            <Input id="build-adapter-parameter-description" {...register("description")} />
          </Field>
          <Field
            error={errors.default?.message}
            htmlFor="build-adapter-parameter-default"
            label="默认值（选填）"
          >
            <Input
              aria-invalid={errors.default ? true : undefined}
              className="font-mono"
              id="build-adapter-parameter-default"
              {...register("default", {
                validate: (value) => !hasControlCharacter(value) || "默认值不能换行",
              })}
            />
          </Field>
          <Controller
            control={control}
            name="required"
            render={({ field }) => (
              <CheckField
                checked={field.value}
                id="build-adapter-parameter-required"
                label="必须填写"
                onChange={field.onChange}
              />
            )}
          />
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel />
          <Button type="submit">{parameter ? "确定" : "添加"}</Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
