import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { buildsSnapshotQueryKey, fetchBuildsSnapshot } from "@/api/builds";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { PageErrorState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listHref } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { applicationsRootQueryKey } from "@/pages/applications";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import { fetchAllReleaseRecordsSnapshot, releaseRecordsAllQueryKey } from "@/pages/release-records";
import { showToast } from "@/store/use-toast-store";

import {
  deleteModule,
  fetchAllModulesSnapshot,
  fetchModuleDetailSnapshot,
  moduleDetailQueryKey,
  modulesAllQueryKey,
  modulesRootQueryKey,
} from "./api/modules-snapshot";
import { ModuleBuildDialog } from "./components/ModuleBuildDialog";
import { ModuleFormDialog } from "./components/ModuleFormDialog";
import { ModuleIntegrationTab } from "./components/ModuleIntegrationTab";
import { ModuleLiveReleasesTab } from "./components/ModuleLiveReleasesTab";
import { ModuleOverviewTab } from "./components/ModuleOverviewTab";
import { ModuleVariablesTab } from "./components/ModuleVariablesTab";
import { useModuleVariables } from "./hooks";
import type { ModuleRecord } from "./types";

const parent = { href: "/modules", label: "模块" };
const recentBuildCount = 4;

export function ModuleDetailPage({ moduleId }: { moduleId: string }) {
  const { data, error, refetch } = useQuery({
    queryFn: () => fetchModuleDetailSnapshot(moduleId),
    queryKey: moduleDetailQueryKey(moduleId),
  });
  const module = data?.modules[0];

  if (module) return <ModuleDetail key={module.id} module={module} />;
  return (
    <PageFrame parent={parent} scoped title="模块详情">
      {error ? (
        <PageErrorState
          message={error.message}
          onRetry={() => void refetch()}
          title="模块加载失败"
        />
      ) : (
        <div className="h-110 animate-pulse rounded-[22px] bg-card" />
      )}
    </PageFrame>
  );
}

function ModuleDetail({ module }: { module: ModuleRecord }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = usePermission();
  const [dialog, setDialog] = useState<"build" | "delete" | "edit" | null>(null);
  const moduleFilters = { applicationId: module.applicationId };
  const { data: modulesSnapshot } = useQuery({
    queryFn: () => fetchAllModulesSnapshot(moduleFilters),
    queryKey: modulesAllQueryKey(moduleFilters),
  });
  const { data: environmentSnapshot } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const buildFilters = {
    applicationId: module.applicationId,
    environment: "",
    moduleId: module.id,
    page: 1,
    pageSize: recentBuildCount,
    status: "",
    triggerType: "",
  } as const;
  const { data: buildsSnapshot } = useQuery({
    queryFn: () => fetchBuildsSnapshot(buildFilters),
    queryKey: buildsSnapshotQueryKey(buildFilters),
  });
  const releaseFilters = { moduleId: module.id, status: "active" } as const;
  const { data: releasesSnapshot } = useQuery({
    queryFn: () => fetchAllReleaseRecordsSnapshot(releaseFilters),
    queryKey: releaseRecordsAllQueryKey(releaseFilters),
  });
  const variables = useModuleVariables(module.id);

  const modules = modulesSnapshot?.modules ?? [module];
  const environments = environmentSnapshot?.environments ?? [];
  const releases = releasesSnapshot?.records;
  const dependents = modules.filter((item) => item.commonModuleId === module.id);
  const buildCount = buildsSnapshot?.pagination.total ?? 0;
  const autoBuildEnvironment = module.buildConfig.autoBuildEnvironment ?? "";
  const relation =
    module.kind === "Common"
      ? dependents.length
        ? `被 ${dependents.length} 个模块依赖`
        : ""
      : module.commonModuleName
        ? `依赖 ${module.commonModuleName}`
        : "";
  const canUpdate = can("module:update", module.applicationId);

  return (
    <>
      <PageFrame
        actions={
          <>
            {canUpdate ? (
              <Button onClick={() => setDialog("edit")} size="lg" type="button" variant="outline">
                <Pencil />
                编辑
              </Button>
            ) : null}
            {can("build:create", module.applicationId) ? (
              <Button onClick={() => setDialog("build")} size="lg" type="button">
                <Plus />
                新建构建
              </Button>
            ) : null}
          </>
        }
        parent={parent}
        scoped
        summary={[module.description, relation].filter(Boolean).join("，") || "没有描述"}
        title={module.name}
      >
        <Tabs className="gap-4" defaultValue="overview">
          <TabsList className="max-lg:w-full">
            <TabsTrigger className="max-lg:px-3" value="overview">
              概览
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="variables">
              变量{variables.data ? ` ${variables.data.length}` : ""}
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="releases">
              生效中{releases ? ` ${releases.length}` : ""}
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="integration">
              接入
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <ModuleOverviewTab
              builds={buildsSnapshot?.builds}
              environmentName={
                environments.find((item) => item.id === autoBuildEnvironment)?.name ??
                autoBuildEnvironment
              }
              module={module}
              modules={modules}
            />
            {can("module:delete", module.applicationId) ? (
              <Button
                className="mt-6"
                onClick={() => setDialog("delete")}
                type="button"
                variant="danger-outline"
              >
                <Trash2 />
                删除模块
              </Button>
            ) : null}
          </TabsContent>
          <TabsContent value="variables">
            <ModuleVariablesTab environments={environments} module={module} query={variables} />
          </TabsContent>
          <TabsContent value="releases">
            <ModuleLiveReleasesTab releases={releases} />
          </TabsContent>
          <TabsContent value="integration">
            <ModuleIntegrationTab module={module} />
          </TabsContent>
        </Tabs>
      </PageFrame>

      {dialog === "edit" ? (
        <ModuleFormDialog
          module={module}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            showToast("已保存，下次构建生效");
          }}
        />
      ) : null}
      {dialog === "build" ? (
        <ModuleBuildDialog module={module} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog
          blockedReason={
            dependents.length
              ? `${dependents.map((item) => item.name).join("、")} 依赖它，要先删除这些模块。`
              : buildCount
                ? `它已经有 ${buildCount} 次构建。有构建或发布记录的模块要留着，方便以后查。`
                : undefined
          }
          description="模块的配置和构建变量会一起删除，不能恢复。代码仓库不受影响。"
          name={module.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteModule(module.id);
            navigate(listHref("/modules"), { replace: true });
            showToast(`${module.name} 已删除`);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: modulesRootQueryKey, refetchType: "none" }),
              queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey }),
            ]);
          }}
        />
      ) : null}
    </>
  );
}
