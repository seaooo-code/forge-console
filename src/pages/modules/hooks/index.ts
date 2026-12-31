import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { buildAdaptersQueryKey, fetchBuildAdapters } from "@/api/build-adapters";
import { buildsAllQueryKey, fetchAllBuildsSnapshot } from "@/api/builds";
import { applicationsAllQueryKey, fetchAllApplicationsSnapshot } from "@/pages/applications";
import { codeSourceConnectionsQueryKey, fetchCodeSourceConnections } from "@/pages/code-sources";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import type { BuildRunRecord } from "@/types/builds";

import {
  fetchAllModulesSnapshot,
  fetchModuleBuildVariables,
  moduleBuildVariablesQueryKey,
  modulesAllQueryKey,
} from "../api/modules-snapshot";
import type { ModuleRow } from "../types";

/** 模块列表：Common 模块排在前面，附上依赖它的模块数量和最近一次构建。 */
export function useModuleRows(applicationId: string) {
  const modules = useQuery({
    queryFn: () => fetchAllModulesSnapshot({ applicationId }),
    queryKey: modulesAllQueryKey({ applicationId }),
  });
  const builds = useQuery({
    queryFn: () => fetchAllBuildsSnapshot({ applicationId }),
    queryKey: buildsAllQueryKey({ applicationId }),
  });
  const rows = useMemo<ModuleRow[] | undefined>(() => {
    const items = modules.data?.modules;
    if (!items) return undefined;
    const latestBuilds = new Map<string, BuildRunRecord>();
    // 构建按时间从新到旧，每个模块只留第一条。
    for (const build of builds.data?.builds ?? []) {
      if (!latestBuilds.has(build.moduleId)) latestBuilds.set(build.moduleId, build);
    }
    return items
      .map((module) => ({
        dependentCount: items.filter((item) => item.commonModuleId === module.id).length,
        latestBuild: latestBuilds.get(module.id),
        module,
      }))
      .sort(
        (a, b) =>
          a.module.applicationId.localeCompare(b.module.applicationId) ||
          Number(b.module.kind === "Common") - Number(a.module.kind === "Common"),
      );
  }, [builds.data, modules.data]);

  return { error: modules.error, refetch: modules.refetch, rows };
}

/** 模块表单里要选的内容：应用、代码源连接、环境和构建适配器。 */
export function useModuleFormOptions() {
  const applications = useQuery({
    queryFn: () => fetchAllApplicationsSnapshot(),
    queryKey: applicationsAllQueryKey,
  });
  const connections = useQuery({
    queryFn: fetchCodeSourceConnections,
    queryKey: codeSourceConnectionsQueryKey,
  });
  const environments = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  // 没有读取权限（非平台管理员或应用负责人）时返回 403，不影响填写其他内容。
  const adapters = useQuery({
    queryFn: () => fetchBuildAdapters(),
    queryKey: buildAdaptersQueryKey(),
    retry: false,
  });

  return {
    adapters,
    applications: applications.data?.applications,
    connections: connections.data,
    environments: environments.data?.environments,
    error: applications.error ?? connections.error ?? environments.error,
  };
}

/** 应用的通用模块。每个应用最多一个，其他模块都依赖它。 */
export function useCommonModule(applicationId: string) {
  const filters = { applicationId, kind: "Common" as const };
  return useQuery({
    queryFn: applicationId ? () => fetchAllModulesSnapshot(filters) : skipToken,
    queryKey: modulesAllQueryKey(filters),
    select: (snapshot) =>
      snapshot.modules.find((module) => module.applicationId === applicationId) ?? null,
  });
}

/** 模块的构建变量，详情页的标签和列表共用。 */
export const useModuleVariables = (moduleId: string) =>
  useQuery({
    queryFn: () => fetchModuleBuildVariables(moduleId),
    queryKey: moduleBuildVariablesQueryKey(moduleId),
    retry: false,
  });
