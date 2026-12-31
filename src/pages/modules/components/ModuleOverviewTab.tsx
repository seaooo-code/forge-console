import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router";

import { buildAdapterDetailQueryKey, fetchBuildAdapter } from "@/api/build-adapters";
import { CodeSourceProviderIcon } from "@/components/common/CodeSourceProviderIcon";
import { KeyValues, RecordRow, RecordTile, SectionCard } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { BuildStatusBadge } from "@/pages/builds";
import type { BuildRunRecord } from "@/types/builds";
import { relativeTime } from "@/utils";
import { buildModeLabels } from "../constants";
import type { ModuleRecord } from "../types";
import { ModuleDependencyCard } from "./ModuleDependencyCard";

const linkClass =
  "rounded-sm underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring";

export function ModuleOverviewTab({
  builds,
  environmentName,
  module,
  modules,
}: {
  /** 最近几次构建；还没加载完时为 undefined。 */
  builds: BuildRunRecord[] | undefined;
  /** 自动构建到哪个环境。 */
  environmentName: string;
  module: ModuleRecord;
  /** 同一个应用的全部模块，用来显示依赖关系。 */
  modules: ModuleRecord[];
}) {
  const { buildConfig: config } = module;
  const buildMode = config.buildMode ?? "dockerfile";
  const adapterId = buildMode === "adapter" ? (config.buildAdapterId ?? "") : "";
  // 只用来取版本、停用状态和参数名称；没有读取权限时显示模块里记下的名称。
  const { data: adapter } = useQuery({
    enabled: adapterId !== "",
    queryFn: () => fetchBuildAdapter(adapterId),
    queryKey: buildAdapterDetailQueryKey(adapterId),
    retry: false,
  });
  const adapterName = config.buildAdapterName || adapter?.name || adapterId;
  const branches = config.autoBuildBranches ?? [];
  const commonId = module.kind === "Common" ? module.id : module.commonModuleId;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
      <div className="grid gap-3 lg:gap-4">
        <SectionCard title="代码">
          <KeyValues
            items={[
              {
                label: "仓库",
                value: module.repositoryWebUrl ? (
                  <a
                    className={linkClass}
                    href={module.repositoryWebUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {module.repositoryFullName}
                    <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5" />
                  </a>
                ) : (
                  module.repositoryFullName
                ),
              },
              {
                label: "代码源",
                value: (
                  <span className="inline-flex items-center gap-1.5">
                    <CodeSourceProviderIcon provider={module.repositoryProvider} />
                    {module.codeSourceConnectionName || module.codeSourceConnectionId}
                  </span>
                ),
              },
              { label: "默认分支", value: module.defaultBranch },
              { label: "负责人", value: module.owner },
              { label: "模块 ID", value: <code className="font-mono">{module.id}</code> },
            ]}
          />
        </SectionCard>
        <SectionCard title="构建">
          <KeyValues
            items={[
              { label: "构建方式", value: buildModeLabels[buildMode] },
              buildMode === "adapter" && {
                label: "适配器",
                value: adapter ? (
                  <Link
                    className={linkClass}
                    to={`/build-adapters/${encodeURIComponent(adapterId)}`}
                  >
                    {adapterName}，第 {adapter.version} 版
                    {adapter.status === "disabled" ? "（已停用）" : ""}
                  </Link>
                ) : (
                  adapterName
                ),
              },
              ...(buildMode === "adapter"
                ? Object.entries(config.buildAdapterParams ?? {}).map(([key, value]) => ({
                    label: adapter?.parameters.find((item) => item.key === key)?.label || key,
                    value: <code className="font-mono">{value}</code>,
                  }))
                : []),
              buildMode === "dockerfile" && {
                label: "Dockerfile",
                value: <code className="font-mono">{config.dockerfilePath || "Dockerfile"}</code>,
              },
              buildMode === "gitlab_ci" && {
                label: "CI 任务",
                value: <code className="font-mono">{config.ciJob}</code>,
              },
              buildMode === "gitlab_ci" && {
                label: "产物目录",
                value: <code className="font-mono">{config.ciArtifactPath || "dist"}</code>,
              },
              buildMode !== "gitlab_ci" && {
                label: "构建目录",
                value:
                  !config.buildContext || config.buildContext === "." ? (
                    "仓库根目录"
                  ) : (
                    <code className="font-mono">{config.buildContext}</code>
                  ),
              },
              {
                label: "自动构建",
                value:
                  branches.length && environmentName
                    ? `推送到 ${branches.join("、")} 时，构建到${environmentName}`
                    : "没有开启",
              },
            ]}
          />
        </SectionCard>
      </div>
      <div className="grid gap-3 lg:gap-4">
        <ModuleDependencyCard
          common={modules.find((item) => item.id === commonId)}
          dependents={
            module.kind === "Common"
              ? modules.filter((item) => item.commonModuleId === module.id)
              : [module]
          }
          module={module}
        />
        <SectionCard
          actions={
            builds?.length ? (
              <Button asChild variant="ghost">
                <Link
                  to={`/builds?applicationId=${encodeURIComponent(module.applicationId)}&moduleId=${encodeURIComponent(module.id)}`}
                >
                  查看全部
                </Link>
              </Button>
            ) : null
          }
          title="最近构建"
        >
          {builds?.length ? (
            <ul className="-mx-2 m-0 list-none p-0">
              {builds.map((build) => (
                <RecordRow
                  key={build.id}
                  leading={
                    <RecordTile
                      className="bg-background max-lg:size-10"
                      tone={build.status === "failed" ? "failed" : "default"}
                    >
                      {build.number}
                    </RecordTile>
                  }
                  sub={`${build.version}，${relativeTime(build.createdAtRaw)}`}
                  title={build.commit.title || build.branch}
                  to={`/builds/${encodeURIComponent(build.id)}`}
                  trailing={<BuildStatusBadge className="bg-background" status={build.status} />}
                />
              ))}
            </ul>
          ) : builds ? (
            <p className="m-0 text-muted-foreground text-sm">还没有构建。</p>
          ) : (
            <div className="h-24 animate-pulse rounded-xl bg-background" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
