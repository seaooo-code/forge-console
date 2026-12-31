import { useQueryClient } from "@tanstack/react-query";
import { ClipboardPaste, Lock, Pencil, Plus, Trash2, Variable } from "lucide-react";
import { useState } from "react";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { PageEmptyState, PageErrorState, RecordTile } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { EnvironmentName, type RuntimeEnvironment } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";
import { relativeTime } from "@/utils";

import {
  deleteModuleBuildVariable,
  ModuleAPIError,
  moduleBuildVariablesQueryKey,
  upsertModuleBuildVariable,
} from "../api/modules-snapshot";
import type { useModuleVariables } from "../hooks";
import type { ModuleBuildVariable, ModuleRecord } from "../types";
import { BuildVariableDialog } from "./BuildVariableDialog";
import { BuildVariablesPasteDialog } from "./BuildVariablesPasteDialog";

type OpenDialog =
  | { kind: "delete" | "edit"; variable: ModuleBuildVariable }
  | { kind: "create" | "paste" }
  | null;

/** 模块的构建变量。没有管理权限时后端返回 403，这里只说明原因。 */
export function ModuleVariablesTab({
  environments,
  module,
  query,
}: {
  environments: RuntimeEnvironment[];
  module: ModuleRecord;
  query: ReturnType<typeof useModuleVariables>;
}) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const { data: variables, error, refetch } = query;
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: moduleBuildVariablesQueryKey(module.id) });

  if (error) {
    return error instanceof ModuleAPIError && error.status === 403 ? (
      <PageEmptyState
        description="变量里可能有密钥，只有能管理这个模块的人可以看。"
        icon={Lock}
        title="你不能查看构建变量"
      />
    ) : (
      <PageErrorState message={error.message} onRetry={() => void refetch()} title="变量加载失败" />
    );
  }
  if (!variables) return <div className="h-60 animate-pulse rounded-[22px] bg-card" />;

  const scopeName = (variable: ModuleBuildVariable) =>
    environments.find((item) => item.id === variable.environmentCode)?.name;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 min-w-0 flex-1 basis-72 text-muted-foreground text-sm">
          构建时传进去的配置。同名时，指定环境的值优先于全部环境的值。
        </p>
        <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
          <Button onClick={() => setDialog({ kind: "paste" })} type="button" variant="outline">
            <ClipboardPaste />
            批量粘贴
          </Button>
          <Button onClick={() => setDialog({ kind: "create" })} type="button">
            <Plus />
            新增变量
          </Button>
        </div>
      </div>

      {variables.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {variables.map((variable) => (
            <li
              className="flex items-center gap-3 rounded-[22px] bg-card p-3 text-sm lg:px-4"
              key={`${variable.key}:${variable.environmentCode}`}
            >
              <RecordTile className="bg-background max-lg:size-10">
                {variable.isSecret ? <Lock /> : <Variable />}
              </RecordTile>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h2 className="m-0 font-medium font-mono text-sm [overflow-wrap:anywhere]">
                    {variable.key}
                  </h2>
                  {variable.environmentCode ? (
                    <EnvironmentName
                      className="text-xs"
                      environmentId={variable.environmentCode}
                      fallback={variable.environmentCode}
                    />
                  ) : (
                    <span className="text-muted-foreground text-xs">全部环境</span>
                  )}
                </div>
                <p className="m-0 text-muted-foreground [overflow-wrap:anywhere]">
                  {variable.isSecret ? (
                    "密钥，保存后不再显示"
                  ) : (
                    <code className="line-clamp-2 font-mono">{variable.value || "空值"}</code>
                  )}
                </p>
              </div>
              <span className="shrink-0 text-muted-foreground text-xs max-lg:hidden">
                {[variable.updatedBy, relativeTime(variable.updatedAt)].filter(Boolean).join("，")}
              </span>
              <div className="flex shrink-0">
                <Button
                  aria-label={`编辑 ${variable.key}`}
                  onClick={() => setDialog({ kind: "edit", variable })}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Pencil />
                </Button>
                <Button
                  aria-label={`删除 ${variable.key}`}
                  onClick={() => setDialog({ kind: "delete", variable })}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <PageEmptyState
          description="需要在构建时传入地址或密钥，就加在这里。"
          icon={Variable}
          title="还没有构建变量"
        />
      )}

      {dialog?.kind === "create" || dialog?.kind === "edit" ? (
        <BuildVariableDialog
          environments={environments}
          existingVariables={variables}
          onClose={() => setDialog(null)}
          onSubmit={async (form) => {
            if (form) {
              await upsertModuleBuildVariable(module.id, form);
              await refresh();
              showToast(`${form.key} 已保存，下次构建生效`);
            }
            setDialog(null);
          }}
          variable={dialog.kind === "edit" ? dialog.variable : undefined}
        />
      ) : null}
      {dialog?.kind === "paste" ? (
        <BuildVariablesPasteDialog
          environments={environments}
          existingVariables={variables}
          onClose={() => {
            // 有一部分可能已经保存。
            void refresh();
            setDialog(null);
          }}
          onDone={(count) => {
            void refresh();
            setDialog(null);
            showToast(`${count} 个变量已保存，下次构建生效`);
          }}
          onSave={async (variable) => {
            await upsertModuleBuildVariable(module.id, variable);
          }}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          description={`${scopeName(dialog.variable) ?? "全部环境"}之后的构建不再带上它，已有的构建不受影响。`}
          name={dialog.variable.key}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteModuleBuildVariable(module.id, dialog.variable);
            await refresh();
            setDialog(null);
            showToast(`${dialog.variable.key} 已删除`);
          }}
        />
      ) : null}
    </>
  );
}
