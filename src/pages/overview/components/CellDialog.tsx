import { ArrowLeft, X } from "lucide-react";
import { useCallback, useState } from "react";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EnvironmentLabel } from "@/components/common/EnvironmentIcon";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/use-permission";
import { ModuleTestPlans, type TestPlanDetail } from "@/pages/test-plans";

import { useRebuild } from "../hooks";
import type { CellActions, CellDialogState, CellTab, ModuleRow, OverviewModel } from "../types";
import { cellId } from "../utils";
import { CurrentTab } from "./CurrentTab";
import { DependencyTab } from "./DependencyTab";
import { HistoryTab } from "./HistoryTab";
import { ReleaseForm } from "./ReleaseForm";

type CellDialogProps = {
  actions: CellActions;
  dialog: CellDialogState;
  model: OverviewModel;
  openTestPlans: TestPlanDetail[];
  rows: ModuleRow[];
  onChange: (dialog: CellDialogState | null) => void;
  onCreateBuild: (defaults: { environment: string; moduleId: string }) => void;
  onNotice: (text: string) => void;
};

/** 格子详情：电脑上是居中弹窗，手机上从底部弹出，不改变后面的页面。 */
export function CellDialog({
  actions,
  dialog,
  model,
  onChange,
  onCreateBuild,
  onNotice,
  openTestPlans,
  rows,
}: CellDialogProps) {
  const { can, canRelease } = usePermission();
  const rebuild = useRebuild();
  const [isDirty, setIsDirty] = useState(false);
  /** 表单填了一半时要去的地方，确认放弃后再过去。 */
  const [pendingLeave, setPendingLeave] = useState<{ to: CellDialogState | null } | null>(null);
  const { key, releaseBuildId, tab } = dialog;

  const row = rows.find((item) => item.module.id === key.moduleId);
  const environment = model.environments.find((item) => item.id === key.environment);
  const leave = useCallback(
    (to: CellDialogState | null) => {
      if (isDirty) setPendingLeave({ to });
      else onChange(to);
    },
    [isDirty, onChange],
  );
  if (!row || !environment) return null;

  const { module } = row;
  const state = actions.stateOf(key);
  const testPlans = actions.testPlansOf(key);
  const releaseBuild = model.builds.find((build) => build.id === releaseBuildId);
  const canCreateBuild = can("build:create", module.applicationId);
  // 弹窗里的跳转都要先经过「填了一半」的检查。
  const dialogActions: CellActions = {
    ...actions,
    open: (nextKey, nextTab) => leave({ key: nextKey, releaseBuildId: "", tab: nextTab }),
    openRelease: (nextKey, buildId) =>
      leave({ key: nextKey, releaseBuildId: buildId, tab: "current" }),
  };

  const build = async (branch: string) => {
    try {
      await rebuild.mutateAsync({ branch, environment: environment.id, moduleId: module.id });
      onNotice(`已开始构建 ${module.name}`);
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "没有构建成功，请重试");
    }
  };

  const header = (
    <header className="flex items-start gap-2">
      {releaseBuild ? (
        <Button
          aria-label="返回"
          className="-ml-1 bg-background"
          onClick={() => leave({ ...dialog, releaseBuildId: "" })}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ArrowLeft />
        </Button>
      ) : null}
      <div className="min-w-0 flex-1">
        <h2 className="m-0 flex min-w-0 items-baseline gap-2" id="cell-dialog-title">
          <span className="truncate font-semibold text-lg">
            {releaseBuild ? `发布 ${module.name}` : module.name}
          </span>
          {releaseBuild ? null : (
            <span className="truncate text-muted-foreground text-xs">{module.description}</span>
          )}
        </h2>
        <p className="m-0 flex min-w-0 items-center gap-2 text-muted-foreground text-xs">
          <EnvironmentLabel environment={environment} suffix="环境" />
          <span className="truncate">
            {key.runtimeVersion ? `运行时 ${key.runtimeVersion}` : ""}
          </span>
        </p>
      </div>
      <Button
        aria-label="关闭"
        className="bg-background"
        onClick={() => leave(null)}
        size="icon"
        type="button"
        variant="ghost"
      >
        <X />
      </Button>
    </header>
  );

  const tabs: { label: string; value: CellTab }[] = [
    { label: "当前", value: "current" },
    { label: testPlans.length ? `提测单 ${testPlans.length}` : "提测单", value: "test-plans" },
  ];
  if (module.kind === "Common") {
    tabs.push({ label: `被依赖 ${row.dependents.length}`, value: "dependency" });
  } else if (row.parent) {
    tabs.push({ label: "依赖", value: "dependency" });
  }
  tabs.push({ label: "历史", value: "history" });

  return (
    <>
      <Modal
        className="max-w-lg bg-card sm:mt-[5vh] sm:max-h-[88vh] sm:self-start"
        isOpen
        labelledBy="cell-dialog-title"
        onClose={() => leave(null)}
      >
        {header}
        {releaseBuild ? (
          <ReleaseForm
            key={releaseBuild.id}
            actions={dialogActions}
            build={releaseBuild}
            environment={environment}
            model={model}
            row={row}
            state={state}
            testPlanCount={testPlans.length}
            onCancel={() => leave({ ...dialog, releaseBuildId: "" })}
            onDirtyChange={setIsDirty}
            onNotice={onNotice}
            onReleased={(text) => {
              setIsDirty(false);
              onChange({ key, releaseBuildId: "", tab: "current" });
              onNotice(text);
            }}
          />
        ) : (
          <Tabs
            className="mt-4 gap-3.5"
            onValueChange={(value) => leave({ key, releaseBuildId: "", tab: value as CellTab })}
            value={tabs.some((item) => item.value === tab) ? tab : "current"}
          >
            <TabsList aria-label={`${module.name} 的内容`} className="w-full">
              {tabs.map((item) => (
                <TabsTrigger key={item.value} className="px-2 tabular-nums" value={item.value}>
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="current">
              <CurrentTab
                key={cellId(key)}
                actions={dialogActions}
                canCreateBuild={canCreateBuild}
                canRelease={canRelease(module.applicationId, environment.protected)}
                canStop={canRelease(
                  module.applicationId,
                  environment.protected,
                  "release:rollback",
                )}
                cellKey={key}
                environment={environment}
                isBuilding={rebuild.isPending}
                module={module}
                state={state}
                testPlans={testPlans}
                onBuild={(branch) => void build(branch)}
                onCreateBuild={() =>
                  onCreateBuild({ environment: environment.id, moduleId: module.id })
                }
                onNotice={onNotice}
              />
            </TabsContent>
            <TabsContent value="test-plans">
              <ModuleTestPlans
                key={cellId(key)}
                canCreateBuild={canCreateBuild}
                environment={environment}
                isBuilding={rebuild.isPending}
                module={module}
                openTestPlans={openTestPlans}
                runtimeVersion={key.runtimeVersion}
                testPlans={testPlans}
                onBuild={(branch) => void build(branch)}
                onDirtyChange={setIsDirty}
                onNotice={onNotice}
              />
            </TabsContent>
            <TabsContent value="dependency">
              <DependencyTab
                actions={dialogActions}
                cellKey={key}
                environments={model.environments}
                rows={rows}
              />
            </TabsContent>
            <TabsContent value="history">
              <HistoryTab
                canRelease={canRelease(module.applicationId, environment.protected)}
                environment={environment}
                model={model}
                module={module}
                state={state}
                onNotice={onNotice}
              />
            </TabsContent>
          </Tabs>
        )}
      </Modal>
      <ConfirmDialog
        cancelLabel="继续填写"
        confirmLabel="放弃"
        description="已经填写的内容不会保存。"
        isOpen={pendingLeave !== null}
        title="放弃刚才填写的内容？"
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          setIsDirty(false);
          setPendingLeave(null);
          onChange(pendingLeave?.to ?? null);
        }}
      />
    </>
  );
}
