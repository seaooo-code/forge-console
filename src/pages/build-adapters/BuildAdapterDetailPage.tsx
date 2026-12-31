import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Power } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { StatusChip } from "@/components/common/StatusChip";
import { PageErrorState, PageFrame } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";
import { relativeTime } from "@/utils";

import {
  BuildAdapterAPIError,
  buildAdapterDetailQueryKey,
  buildAdapterDraftPreviewQueryKey,
  buildAdaptersRootQueryKey,
  fetchBuildAdapter,
  previewBuildAdapterDraft,
  updateBuildAdapter,
} from "./api/build-adapters-snapshot";
import { BuildAdapterFilesTab } from "./components/BuildAdapterFilesTab";
import { BuildAdapterInfoDialog } from "./components/BuildAdapterInfoDialog";
import { BuildAdapterParametersTab } from "./components/BuildAdapterParametersTab";
import { BuildAdapterPreviewTab } from "./components/BuildAdapterPreviewTab";
import { BuildAdapterStatusDialog } from "./components/BuildAdapterStatusDialog";
import { BuildAdapterTemplateGuide } from "./components/BuildAdapterTemplateGuide";
import { TemplateEditor } from "./components/TemplateEditor";
import { buildAdapterPreviewDebounceMs, dockerfileTemplateName } from "./constants";
import type {
  BuildAdapter,
  BuildAdapterDraft,
  BuildAdapterPreviewFormState,
  BuildAdapterTemplateError,
} from "./types";
import {
  buildAdapterToDraft,
  buildDraftPreviewPayload,
  buildUpdatePayload,
  formatTemplateLocation,
  getSaveTemplateError,
} from "./utils";

const parent = { href: "/build-adapters", label: "构建适配器" };

export function BuildAdapterDetailPage({ adapterId }: { adapterId: string }) {
  const { data, error, refetch } = useQuery({
    queryFn: () => fetchBuildAdapter(adapterId),
    queryKey: buildAdapterDetailQueryKey(adapterId),
    retry: false,
  });

  if (data) return <BuildAdapterDetail latest={data} />;
  return (
    <PageFrame parent={parent} title="适配器详情">
      {error ? (
        <PageErrorState
          message={
            error instanceof BuildAdapterAPIError && error.status === 404
              ? "它可能已经被删除。"
              : error.message
          }
          onRetry={() => void refetch()}
          title="适配器加载失败"
        />
      ) : (
        <div className="h-110 animate-pulse rounded-[22px] bg-card" />
      )}
    </PageFrame>
  );
}

/** 步骤、参数和文件的修改先留在页面上，一起保存成新的一版。 */
function BuildAdapterDetail({ latest }: { latest: BuildAdapter }) {
  const queryClient = useQueryClient();
  const readOnly = !usePermission().can("build_adapter:manage");
  // 修改是在哪一版上做的。和 latest 不一样，说明别人在这期间保存过。
  const [base, setBase] = useState(latest);
  const [dialog, setDialog] = useState<"info" | "status" | null>(null);
  const [saveError, setSaveError] = useState<{
    message: string;
    template: BuildAdapterTemplateError | null;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const form = useForm<BuildAdapterDraft>({ defaultValues: buildAdapterToDraft(latest) });
  const previewForm = useForm<BuildAdapterPreviewFormState>({
    defaultValues: { moduleId: "", params: {} },
  });
  const draft = useWatch({ control: form.control }) as BuildAdapterDraft;
  const preview = useWatch({ control: previewForm.control }) as BuildAdapterPreviewFormState;
  const changes = buildUpdatePayload(draft, base);
  const isDirty = Object.keys(changes).length > 0;
  const isStale = latest.version > base.version;

  const resetTo = (adapter: BuildAdapter) => {
    setBase(adapter);
    setSaveError(null);
    form.reset(buildAdapterToDraft(adapter));
  };
  // 自己没有修改时，直接换成别人保存的新版本。
  if (isStale && !isDirty) resetTo(latest);

  const payload = JSON.stringify(buildDraftPreviewPayload(draft, preview));
  const debouncedPayload = useDebouncedValue(payload, buildAdapterPreviewDebounceMs);
  const previewQuery = useQuery({
    enabled: !readOnly && draft.dockerfileTemplate.trim() !== "",
    gcTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: () => previewBuildAdapterDraft(JSON.parse(debouncedPayload)),
    queryKey: buildAdapterDraftPreviewQueryKey(debouncedPayload),
    retry: false,
  });
  const previewError =
    previewQuery.data && !previewQuery.data.ok && previewQuery.data.error?.template
      ? previewQuery.data.error
      : null;
  const templateError = saveError?.template ?? previewError;

  const save = async () => {
    setSaveError(null);
    if (!draft.dockerfileTemplate.trim()) {
      setSaveError({ message: "构建步骤不能是空的。", template: null });
      return;
    }
    setIsSaving(true);
    try {
      // 带上修改基于的版本，别人在这期间保存过时后端返回 409，不会互相覆盖。
      const updated = await updateBuildAdapter(base.id, {
        ...changes,
        expectedVersion: base.version,
      });
      queryClient.setQueryData(buildAdapterDetailQueryKey(base.id), updated);
      resetTo(updated);
      showToast(`已保存为第 ${updated.version} 版，之后的构建会用它`);
      await queryClient.invalidateQueries({ queryKey: buildAdaptersRootQueryKey });
    } catch (error) {
      if (error instanceof BuildAdapterAPIError && error.status === 409) {
        // 拿到最新版本后，页面上会说明别人保存过。
        await queryClient.invalidateQueries({ queryKey: buildAdapterDetailQueryKey(base.id) });
      } else {
        const template = getSaveTemplateError(error);
        setSaveError({
          message: template
            ? `${formatTemplateLocation(template)}：${template.message}`
            : error instanceof Error
              ? error.message
              : "请重试",
          template,
        });
      }
    }
    setIsSaving(false);
  };

  const isActive = latest.status === "active";
  const changeDraft = (patch: Partial<BuildAdapterDraft>) => {
    setSaveError(null);
    for (const [key, value] of Object.entries(patch)) {
      form.setValue(key as keyof BuildAdapterDraft, value);
    }
  };

  return (
    <>
      <PageFrame
        actions={
          readOnly ? null : (
            <>
              <Button onClick={() => setDialog("status")} size="lg" type="button" variant="outline">
                <Power />
                {isActive ? "停用" : "启用"}
              </Button>
              <Button onClick={() => setDialog("info")} size="lg" type="button" variant="outline">
                <Pencil />
                改名称和说明
              </Button>
            </>
          )
        }
        parent={parent}
        summary={latest.description || "没有说明"}
        title={latest.name}
      >
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted-foreground text-sm">
          <StatusChip kind={isActive ? "ok" : "canceled"}>
            {isActive ? "已启用" : "已停用"}
          </StatusChip>
          <span>
            第 {latest.version} 版，
            {latest.moduleCount ? `${latest.moduleCount} 个模块在用` : "没有模块在用"}，
            {latest.updatedBy?.name ? `${latest.updatedBy.name} ` : ""}
            {relativeTime(latest.updatedAt)}更新
          </span>
        </div>
        {isStale ? (
          <Alert
            action={
              <Button onClick={() => resetTo(latest)} type="button" variant="outline">
                放弃我的修改，看最新版
              </Button>
            }
            className="mb-3"
            variant="warning"
          >
            {latest.updatedBy?.name || "别人"}刚刚保存了第 {latest.version}{" "}
            版，你的修改不能再保存。需要的话，先把自己改的内容复制出来。
          </Alert>
        ) : isDirty ? (
          <Alert
            action={
              <span className="flex flex-wrap gap-2">
                <Button
                  disabled={isSaving}
                  onClick={() => resetTo(latest)}
                  type="button"
                  variant="outline"
                >
                  放弃修改
                </Button>
                <Button loading={isSaving} onClick={() => void save()} type="button">
                  保存为第 {base.version + 1} 版
                </Button>
              </span>
            }
            className="mb-3"
          >
            有修改还没保存。保存后，之后的构建会用新的内容。
          </Alert>
        ) : null}
        {saveError ? (
          <Alert className="mb-3" variant="danger">
            没有保存成功。{saveError.message}
          </Alert>
        ) : null}

        <Tabs className="gap-4" defaultValue="template">
          <TabsList className="max-lg:w-full">
            <TabsTrigger className="max-lg:px-3" value="template">
              步骤
            </TabsTrigger>
            {readOnly ? null : (
              <TabsTrigger className="max-lg:px-3" value="preview">
                预览
              </TabsTrigger>
            )}
            <TabsTrigger className="max-lg:px-3" value="parameters">
              参数 {draft.parameters.length}
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="files">
              文件 {draft.files.length}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="template">
            <div className="grid items-start gap-3 lg:grid-cols-[2fr_1fr] lg:gap-4">
              <div className="min-w-0">
                <label className="mb-2 block font-medium text-sm" htmlFor="build-adapter-template">
                  构建步骤，Dockerfile 写法
                </label>
                <TemplateEditor
                  error={templateError?.template === dockerfileTemplateName ? templateError : null}
                  field={form.register("dockerfileTemplate", {
                    onChange: () => setSaveError(null),
                  })}
                  id="build-adapter-template"
                  minRows={18}
                  readOnly={readOnly}
                  value={draft.dockerfileTemplate}
                />
                <p className="mt-2 mb-0 text-muted-foreground text-sm">
                  构建完要把产物放在 dist 目录：dist/forge.json，以及每个平台一个文件夹。
                </p>
              </div>
              <BuildAdapterTemplateGuide />
            </div>
          </TabsContent>
          <TabsContent value="preview">
            <BuildAdapterPreviewTab
              form={previewForm}
              isPending={payload !== debouncedPayload || previewQuery.isFetching}
              parameters={draft.parameters}
              query={previewQuery}
            />
          </TabsContent>
          <TabsContent value="parameters">
            <BuildAdapterParametersTab
              isParameterUsed={(key) =>
                [draft.dockerfileTemplate, ...draft.files.map((file) => file.content)].some(
                  (text) => new RegExp(`\\.Params\\.${key}\\b`).test(text),
                )
              }
              onChange={(parameters) => changeDraft({ parameters })}
              parameters={draft.parameters}
              readOnly={readOnly}
            />
          </TabsContent>
          <TabsContent value="files">
            <BuildAdapterFilesTab
              error={templateError}
              files={draft.files}
              onChange={(files) => changeDraft({ files })}
              readOnly={readOnly}
            />
          </TabsContent>
        </Tabs>
      </PageFrame>

      {dialog === "info" ? (
        <BuildAdapterInfoDialog
          adapter={latest}
          onClose={() => setDialog(null)}
          onSaved={(adapter) => {
            // 只改了名称和说明，页面上没保存的步骤修改继续保留。
            setBase(adapter);
            queryClient.setQueryData(buildAdapterDetailQueryKey(adapter.id), adapter);
            setDialog(null);
            showToast("已保存");
          }}
        />
      ) : null}
      {dialog === "status" ? (
        <BuildAdapterStatusDialog adapter={latest} onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
}
