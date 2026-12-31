import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, PageEmptyState } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { buildAdapterFilesDir, maxBuildAdapterFiles } from "../constants";
import type { BuildAdapterFileFormState, BuildAdapterTemplateError } from "../types";
import { validateBuildAdapterFilePath } from "../utils";
import { TemplateEditor } from "./TemplateEditor";

type OpenDialog = { index: number; kind: "delete" | "form" } | null;

/** 构建时放进仓库的脚本和配置。改动先留在页面上，和步骤一起保存。 */
export function BuildAdapterFilesTab({
  error,
  files,
  onChange,
  readOnly,
}: {
  error: BuildAdapterTemplateError | null;
  files: BuildAdapterFileFormState[];
  onChange: (files: BuildAdapterFileFormState[]) => void;
  readOnly: boolean;
}) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const target = dialog ? files[dialog.index] : undefined;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">
          构建时会放到仓库的 {buildAdapterFilesDir}{" "}
          目录里，步骤里可以直接使用。里面也能用变量和参数。
        </p>
        {readOnly ? null : (
          <Button
            className="max-sm:w-full"
            disabled={files.length >= maxBuildAdapterFiles}
            onClick={() => setDialog({ index: files.length, kind: "form" })}
            type="button"
            variant="outline"
          >
            <Plus />
            添加文件
          </Button>
        )}
      </div>
      {files.length ? (
        <ul className="m-0 grid list-none gap-3 p-0">
          {files.map((file, index) => {
            const fileError = error?.template === file.path ? error : null;
            return (
              <EntityCard
                actions={
                  <>
                    <Button
                      aria-label={`${readOnly ? "查看" : "编辑"} ${file.path}`}
                      onClick={() => setDialog({ index, kind: "form" })}
                      type="button"
                      variant="outline"
                    >
                      <Pencil />
                      {readOnly ? "查看" : "编辑"}
                    </Button>
                    {readOnly ? null : (
                      <Button
                        aria-label={`删除 ${file.path}`}
                        onClick={() => setDialog({ index, kind: "delete" })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </>
                }
                icon={FileText}
                key={file.path}
                status={
                  fileError ? (
                    <StatusChip kind="failed">
                      {fileError.line ? `第 ${fileError.line} 行有错` : "有错"}
                    </StatusChip>
                  ) : null
                }
                sub={fileError?.message ?? `${file.content.split("\n").length} 行`}
                title={<code className="font-mono text-sm">{file.path}</code>}
              />
            );
          })}
        </ul>
      ) : (
        <PageEmptyState
          description="步骤里需要脚本或配置文件时，加在这里。"
          icon={FileText}
          title="没有辅助文件"
        />
      )}

      {dialog?.kind === "form" ? (
        <FileDialog
          error={target && error?.template === target.path ? error : null}
          file={target}
          onClose={() => setDialog(null)}
          onSubmit={(file) => {
            const next = [...files];
            next[dialog.index] = file;
            onChange(next);
            setDialog(null);
          }}
          otherPaths={files.filter((_, index) => index !== dialog.index).map((file) => file.path)}
          readOnly={readOnly}
        />
      ) : null}
      {dialog?.kind === "delete" && target ? (
        <DeleteDialog
          description="保存后生效。如果步骤里还在用它，之后的构建会失败。"
          name={target.path}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            onChange(files.filter((_, index) => index !== dialog.index));
            setDialog(null);
          }}
        />
      ) : null}
    </>
  );
}

function FileDialog({
  error,
  file,
  onClose,
  onSubmit,
  otherPaths,
  readOnly,
}: {
  error: BuildAdapterTemplateError | null;
  file?: BuildAdapterFileFormState;
  onClose: () => void;
  onSubmit: (file: BuildAdapterFileFormState) => void;
  otherPaths: string[];
  readOnly: boolean;
}) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<BuildAdapterFileFormState>({ defaultValues: file ?? { content: "", path: "" } });
  const content = useWatch({ control, name: "content" });

  return (
    <FormDialog
      className="max-w-2xl"
      isOpen
      labelledBy="build-adapter-file-title"
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => onSubmit({ ...form, path: form.path.trim() }))}
      >
        <FormDialogHeader title={file?.path ?? "添加文件"} titleId="build-adapter-file-title" />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.path?.message}
            hint={`会放到 ${buildAdapterFilesDir} 目录下，可以带子目录`}
            htmlFor="build-adapter-file-path"
            label="文件名"
          >
            <Input
              aria-invalid={errors.path ? true : undefined}
              className="font-mono"
              id="build-adapter-file-path"
              placeholder="例如：build.sh"
              readOnly={readOnly}
              {...register("path", {
                validate: (value) => {
                  const path = value.trim();
                  if (otherPaths.includes(path)) return "已经有同名文件";
                  const conflict = otherPaths.find(
                    (other) => other.startsWith(`${path}/`) || path.startsWith(`${other}/`),
                  );
                  return conflict
                    ? `和 ${conflict} 冲突，一个名称不能既是文件又是目录`
                    : validateBuildAdapterFilePath(value);
                },
              })}
            />
          </Field>
          <Field htmlFor="build-adapter-file-content" label="内容">
            <TemplateEditor
              error={error}
              field={register("content")}
              id="build-adapter-file-content"
              minRows={10}
              readOnly={readOnly}
              value={content}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter>
          {readOnly ? (
            <Button onClick={onClose} type="button">
              关闭
            </Button>
          ) : (
            <>
              <FormDialogCancel />
              <Button type="submit">{file ? "确定" : "添加"}</Button>
            </>
          )}
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
