import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { buildsRootQueryKey, createBuild } from "@/api/builds";
import { ApplicationSwitcher } from "@/components/common/ApplicationSwitcher";
import { EnvironmentIconGlyph } from "@/components/common/EnvironmentIcon";
import { Canvas, PageCrumb, PageEmptyState, PageErrorState } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";
import { usePermission } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { BuildCreateDialog } from "@/pages/builds";
import { useOpenTestPlans } from "@/pages/test-plans";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";

import { CellDialog } from "./components/CellDialog";
import { OverviewSummary } from "./components/OverviewSummary";
import { PhoneRoutes } from "./components/PhoneRoutes";
import { PickApplication } from "./components/PickApplication";
import { RecentReleases } from "./components/RecentReleases";
import { RouteMatrix } from "./components/RouteMatrix";
import { useOverviewData } from "./hooks";
import type { CellActions, CellDialogState, RuntimeGroup } from "./types";
import {
  buildCellState,
  buildRouteCells,
  cellId,
  collectRuntimeGroups,
  orderModules,
  relativeTime,
  splitRuntimeGroups,
} from "./utils";

type OverviewPageProps = {
  onCreateApplication: () => void;
  onCreateEnvironment: () => void;
  onCreateModule: () => void;
  onCreateStorage: () => void;
  onOpenBuild: (buildId: string) => void;
};

export function OverviewPage({
  onCreateApplication,
  onCreateEnvironment,
  onCreateModule,
  onCreateStorage,
  onOpenBuild,
}: OverviewPageProps) {
  const applicationId = useApplicationScopeStore((state) => state.applicationId);
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const queryClient = useQueryClient();
  const { can, canRelease } = usePermission();
  const { connections, error, isLoading, model, refetch } = useOverviewData(applicationId);
  // 提测单读不到时线上现状照常显示，只是没有提测单标记。
  const { testPlans } = useOpenTestPlans(applicationId);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [phoneEnvironmentId, setPhoneEnvironmentId] = useState("");
  const [dialog, setDialog] = useState<CellDialogState | null>(null);
  const [buildDefaults, setBuildDefaults] = useState<{
    environment?: string;
    moduleId?: string;
  } | null>(null);
  const [buildError, setBuildError] = useState("");
  const [toast, setToast] = useState("");

  const { history, leading } = useMemo(
    () => splitRuntimeGroups(model ? collectRuntimeGroups(model) : []),
    [model],
  );
  const rows = useMemo(() => orderModules(model?.modules ?? []), [model]);
  const cells = useMemo(() => (model ? buildRouteCells(model) : new Map()), [model]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!applicationId) {
    return (
      <OverviewFrame isPhone={isPhone} summary="线上现状按应用展示，先选一个应用。">
        <PickApplication
          onCreateApplication={onCreateApplication}
          onCreateEnvironment={onCreateEnvironment}
          onCreateStorage={onCreateStorage}
        />
      </OverviewFrame>
    );
  }
  if (error) {
    return (
      <OverviewFrame isPhone={isPhone}>
        <PageErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
          title="线上现状加载失败"
        />
      </OverviewFrame>
    );
  }
  if (isLoading || !model) {
    return (
      <OverviewFrame isPhone={isPhone} summary="正在加载">
        <div className="h-110 animate-pulse rounded-[22px] bg-card" />
      </OverviewFrame>
    );
  }

  const { environments, modules } = model;
  const canCreateBuild = can("build:create", applicationId);
  const actions: CellActions = {
    open: (key, tab) => setDialog({ key, releaseBuildId: "", tab }),
    openBuild: onOpenBuild,
    openRelease: (key, buildId) => setDialog({ key, releaseBuildId: buildId, tab: "current" }),
    // 还没产出版本号的构建（排队、构建中、失败）不知道属于哪个版本，统一放在最上面那一段。
    stateOf: (key) =>
      buildCellState(
        model,
        cells.get(cellId(key)),
        key,
        key.runtimeVersion === leading[0]?.runtimeVersion,
      ),
    testPlansOf: (key) =>
      testPlans.filter(
        (plan) =>
          plan.testPlan.environment === key.environment &&
          plan.items.some(
            (item) =>
              item.moduleId === key.moduleId &&
              // 条目还没有构建时不知道版本，和等待中的构建一样放在最上面那一段。
              (item.runtimeVersion || leading[0]?.runtimeVersion) === key.runtimeVersion,
          ),
      ),
  };
  const canReleaseTo = (environmentId: string) =>
    canRelease(
      applicationId,
      environments.find((item) => item.id === environmentId)?.protected ?? true,
    );
  const phoneEnvironment =
    environments.find((item) => item.id === phoneEnvironmentId) ?? environments.at(-1);
  const hasContent = modules.length > 0 && environments.length > 0;

  const renderGroup = (group: RuntimeGroup) => (
    <section
      key={group.runtimeVersion || "none"}
      aria-label={group.runtimeVersion ? `运行时版本 ${group.runtimeVersion}` : "模块与环境"}
    >
      {leading.length > 1 || !leading.includes(group) ? (
        <p className="m-0 mb-2.5 text-muted-foreground text-xs max-lg:px-2">
          <span className="mr-2 font-semibold text-foreground text-sm">
            运行时 {group.runtimeVersion}
          </span>
          {group.isActive ? "" : "没有生效中的发布，"}
          {relativeTime(group.lastActivityRaw)}有活动
        </p>
      ) : null}
      {isPhone && phoneEnvironment ? (
        <PhoneRoutes
          actions={actions}
          canRelease={canReleaseTo(phoneEnvironment.id)}
          environment={phoneEnvironment}
          model={model}
          rows={rows}
          runtimeVersion={group.runtimeVersion}
        />
      ) : (
        <RouteMatrix
          actions={actions}
          canReleaseTo={canReleaseTo}
          model={model}
          rows={rows}
          runtimeVersion={group.runtimeVersion}
        />
      )}
    </section>
  );

  return (
    <>
      <OverviewFrame
        action={
          canCreateBuild && hasContent ? (
            <Button onClick={() => setBuildDefaults({})} size="lg" type="button">
              <Plus />
              新建构建
            </Button>
          ) : null
        }
        filters={
          hasContent
            ? environments.map((environment) => {
                const failedCount = modules.filter(
                  (module) =>
                    actions.stateOf({
                      environment: environment.id,
                      moduleId: module.id,
                      runtimeVersion: leading[0].runtimeVersion,
                    }).failed,
                ).length;
                const isSelected = environment.id === phoneEnvironment?.id;
                return (
                  <Button
                    key={environment.id}
                    aria-pressed={isSelected}
                    className={cn(
                      "h-11 bg-background dark:bg-secondary",
                      isSelected &&
                        "bg-env text-background hover:bg-env hover:text-background dark:bg-env",
                    )}
                    data-env-tone={environment.tone}
                    onClick={() => setPhoneEnvironmentId(environment.id)}
                    type="button"
                    variant="ghost"
                  >
                    <EnvironmentIconGlyph icon={environment.icon} />
                    {environment.name}
                    {failedCount ? ` ${failedCount} 个失败` : ""}
                  </Button>
                );
              })
            : null
        }
        isPhone={isPhone}
        summary={
          hasContent ? (
            <OverviewSummary
              actions={actions}
              connections={connections}
              groups={leading}
              model={model}
              rows={rows}
            />
          ) : undefined
        }
      >
        {hasContent ? (
          <div className="flex flex-col gap-7">
            {leading.map(renderGroup)}
            {history.length ? (
              <Button
                aria-expanded={isHistoryOpen}
                className="-my-2 -ml-3 max-w-full self-start px-3 font-normal text-muted-foreground"
                onClick={() => setIsHistoryOpen(!isHistoryOpen)}
                type="button"
                variant="ghost"
              >
                <ChevronRight
                  className={cn("transition-transform", isHistoryOpen && "rotate-90")}
                />
                <span className="truncate">
                  {history.length} 个历史版本
                  {isHistoryOpen
                    ? ""
                    : `：${history
                        .slice(0, 3)
                        .map((group) => group.runtimeVersion)
                        .join("、")}${history.length > 3 ? " 等" : ""}`}
                </span>
              </Button>
            ) : null}
            {isHistoryOpen ? history.map(renderGroup) : null}
          </div>
        ) : (
          <PageEmptyState
            title={modules.length ? "还没有环境" : "这个应用还没有模块"}
            description={
              modules.length
                ? "先创建环境，再把构建发布到环境里。"
                : "新建模块并完成第一次构建后，这里会显示它在各个环境的线上版本。"
            }
            action={
              <Button onClick={modules.length ? onCreateEnvironment : onCreateModule} type="button">
                {modules.length ? "创建环境" : "新建模块"}
              </Button>
            }
          />
        )}
        <RecentReleases applicationId={applicationId} environments={environments} />
      </OverviewFrame>

      {dialog ? (
        <CellDialog
          actions={actions}
          dialog={dialog}
          model={model}
          openTestPlans={testPlans}
          rows={rows}
          onChange={setDialog}
          onCreateBuild={setBuildDefaults}
          onNotice={setToast}
        />
      ) : null}

      <BuildCreateDialog
        defaults={buildDefaults ?? undefined}
        environmentOptions={environments.map((item) => ({ label: item.name, value: item.id }))}
        isEnvironmentsFetching={false}
        isModulesFetching={false}
        isOpen={buildDefaults !== null}
        moduleOptions={modules.map((module) => ({
          applicationName: module.applicationName,
          defaultBranch: module.defaultBranch ?? "",
          label: module.name,
          repositoryFullName: module.repositoryFullName ?? "",
          value: module.id,
        }))}
        submitError={buildError}
        onClose={() => {
          setBuildDefaults(null);
          setBuildError("");
        }}
        onSubmit={async (form) => {
          setBuildError("");
          try {
            await createBuild(form);
            setBuildDefaults(null);
            setToast(
              `已开始构建 ${modules.find((module) => module.id === form.moduleId)?.name ?? ""}`,
            );
            await queryClient.invalidateQueries({ queryKey: buildsRootQueryKey });
          } catch (createError) {
            setBuildError(
              createError instanceof Error ? createError.message : "提交构建失败，请稍后重试",
            );
          }
        }}
      />

      <output
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed bottom-24 left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-foreground px-5 py-2.5 text-background text-sm shadow-raise transition-all motion-reduce:transition-none lg:bottom-8",
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        {toast}
      </output>
    </>
  );
}

/** 页面框架：电脑上标题在白色主区里；手机上标题和环境切换在渐变底上，下面是白色内容区。 */
function OverviewFrame({
  action,
  children,
  filters,
  isPhone,
  summary,
}: {
  action?: ReactNode;
  children: ReactNode;
  /** 手机上的环境切换。 */
  filters?: ReactNode;
  isPhone: boolean;
  summary?: ReactNode;
}) {
  if (isPhone) {
    return (
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-5 pt-3 pb-3">
          <div className="flex min-h-11 items-center gap-2">
            <h1 className="m-0 flex-1 font-semibold text-2xl tracking-tight">线上现状</h1>
            <ApplicationSwitcher className="-mr-3" />
          </div>
          {summary ? <p className="m-0 text-muted-foreground text-sm">{summary}</p> : null}
        </header>
        {filters ? (
          <div className="flex gap-2 overflow-x-auto px-4 pt-0.5 pb-3 [scrollbar-width:none]">
            {filters}
          </div>
        ) : null}
        <Canvas className="px-3 pt-3">
          {action ? <div className="mb-3 grid px-1 pt-1">{action}</div> : null}
          {children}
        </Canvas>
      </div>
    );
  }
  return (
    <Canvas>
      <PageCrumb scoped title="线上现状" />
      <header className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 font-semibold text-2xl tracking-tight">线上现状</h1>
          {summary ? <p className="m-0 mt-1 text-muted-foreground text-sm">{summary}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </Canvas>
  );
}
