import { useQuery } from "@tanstack/react-query";
import { Ban, ChevronRight, CircleAlert, ExternalLink, Rocket, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { buildAdapterDetailQueryKey, fetchBuildAdapter } from "@/api/build-adapters";
import { fetchModuleDetailSnapshot, moduleDetailQueryKey } from "@/api/modules";
import { CommitCard } from "@/components/common/CommitInfo";
import { ReleaseCommitDiff } from "@/components/common/ReleaseCommitDiff";
import { KeyValues, PageErrorState, PageFrame, SectionCard } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnvironmentName } from "@/pages/environments";
import { formatTime } from "@/utils";

import { buildDetailQueryKey, fetchBuildDetail } from "./api/builds-snapshot";
import { ArtifactTreePanel } from "./components/ArtifactTreePanel";
import { BuildLogPanel } from "./components/BuildLogPanel";
import { BuildOperationDialogs } from "./components/BuildOperationDialogs";
import { BuildStatusBadge } from "./components/BuildStatusBadge";
import {
  buildDetailRefetchIntervalMs,
  buildPlatformLabels,
  repositoryProviderLabels,
} from "./constants";
import { useBuildOperations, useBuildReleaseStates } from "./hooks";
import type { BuildPlatform, BuildRecordDetail } from "./types";
import {
  describeReleaseState,
  getArtifactBaseURL,
  getStorageConfigurationDisplayName,
  isLiveBuildStatus,
} from "./utils";

const parent = { href: "/builds", label: "构建" };

const linkClass =
  "inline-flex items-center gap-1 rounded-sm underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring";

export function BuildDetailPage({ buildId }: { buildId: string }) {
  const {
    data: build,
    error,
    refetch,
  } = useQuery({
    queryFn: () => fetchBuildDetail(buildId),
    queryKey: buildDetailQueryKey(buildId),
    refetchInterval: (query) => {
      const current = query.state.data as BuildRecordDetail | undefined;
      return isLiveBuildStatus(current?.status) ? buildDetailRefetchIntervalMs : false;
    },
  });

  if (build) return <BuildDetail key={build.id} build={build} />;
  return (
    <PageFrame parent={parent} scoped title="构建详情">
      {error ? (
        <PageErrorState
          message={error.message}
          onRetry={() => void refetch()}
          title="构建加载失败"
        />
      ) : (
        <div className="h-110 animate-pulse rounded-[22px] bg-card" />
      )}
    </PageFrame>
  );
}

function BuildDetail({ build }: { build: BuildRecordDetail }) {
  const { getActiveFull, getReleaseState } = useBuildReleaseStates(build.applicationId);
  const operations = useBuildOperations();
  const isLive = isLiveBuildStatus(build.status);
  const isRetryable = build.status === "failed" || build.status === "canceled";
  const [tab, setTab] = useState(isLive || isRetryable ? "logs" : "commit");
  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchModuleDetailSnapshot(build.moduleId),
    queryKey: moduleDetailQueryKey(build.moduleId),
  });
  const buildAdapterId = build.buildAdapterId;
  // 读取适配器需要平台管理员或应用负责人权限；读不到时回退到模块里记录的名称或 id。
  const { data: buildAdapter } = useQuery({
    enabled: buildAdapterId !== "",
    queryFn: () => fetchBuildAdapter(buildAdapterId),
    queryKey: buildAdapterDetailQueryKey(buildAdapterId),
    retry: false,
  });

  const module = moduleSnapshot?.modules[0];
  const adapterName =
    buildAdapter?.name ||
    (module?.buildConfig.buildAdapterId === buildAdapterId
      ? module?.buildConfig.buildAdapterName
      : "") ||
    buildAdapterId;
  const releaseState = getReleaseState(build);
  const activeFull = getActiveFull(build);
  const buildLink = (id: string, label: string) => (
    <Link className={linkClass} to={`/builds/${encodeURIComponent(id)}`}>
      {label}
    </Link>
  );
  const creator = build.createdBy?.name;

  const actions = (
    <>
      {build.artifactUrl !== "-" ? (
        <Button asChild size="lg" variant="outline">
          <a href={build.artifactUrl} rel="noreferrer" target="_blank">
            <ExternalLink />
            打开产物
          </a>
        </Button>
      ) : null}
      {operations.canBuild(build) && isLive ? (
        <Button
          onClick={() => operations.requestCancel(build)}
          size="lg"
          type="button"
          variant="outline"
        >
          <Ban />
          取消构建
        </Button>
      ) : null}
      {operations.canPublish(build) ? (
        <Button
          onClick={() => operations.requestRelease(build)}
          size="lg"
          type="button"
          variant={releaseState.kind === "release" ? "default" : "outline"}
        >
          <Rocket />
          {releaseState.kind === "rollback" ? "回退到此构建" : `发布到${build.environmentName}`}
        </Button>
      ) : null}
    </>
  );

  return (
    <PageFrame
      actions={
        build.artifactUrl !== "-" || operations.canPublish(build) || isLive ? actions : undefined
      }
      parent={parent}
      scoped
      summary={build.commit.title || `${build.branch} 分支`}
      title={`${build.module} ${build.number}`}
    >
      {isRetryable ? (
        <div
          className={`mb-4 flex flex-wrap items-start gap-3 rounded-[22px] px-4 py-3.5 lg:px-5 ${
            build.status === "failed" ? "bg-destructive-soft" : "bg-card"
          }`}
        >
          <CircleAlert
            aria-hidden="true"
            className={`mt-0.5 size-5 shrink-0 ${build.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}
          />
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="m-0 font-semibold text-base">
              {build.status === "failed" ? "构建失败" : "构建已取消"}
            </h2>
            {build.errorMessage ? (
              <p className="m-0 mt-0.5 whitespace-pre-wrap font-mono text-sm [overflow-wrap:anywhere]">
                {build.errorMessage}
              </p>
            ) : null}
            <p className="m-0 mt-1 text-sm">
              重新构建会使用 {build.branch} 分支的最新提交。线上版本不受影响。
            </p>
          </div>
          {operations.canBuild(build) ? (
            <Button
              className="max-sm:w-full"
              loading={operations.retryingBuildId === build.id}
              onClick={() => operations.retry(build)}
              type="button"
            >
              {operations.retryingBuildId === build.id ? null : <RotateCcw />}
              重新构建
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_304px] xl:gap-6">
        <Tabs className="min-w-0 gap-3" onValueChange={setTab} value={tab}>
          <TabsList className="max-lg:w-full">
            <TabsTrigger value="logs">{isLive ? "实时日志" : "日志"}</TabsTrigger>
            <TabsTrigger value="commit">提交</TabsTrigger>
            <TabsTrigger value="artifacts">产物</TabsTrigger>
          </TabsList>
          <TabsContent value="logs">
            <BuildLogPanel buildId={build.id} isLive={isLive} />
          </TabsContent>
          <TabsContent value="commit">
            <SectionCard title="这次构建的提交">
              <CommitCard className="bg-background" commit={build.commit} />
              {build.status === "success" && build.runtimeVersion ? (
                <div className="mt-4">
                  <ReleaseCommitDiff
                    branch={build.branch}
                    buildId={build.id}
                    commitSha={build.commitSha}
                    moduleId={build.moduleId}
                    online={activeFull}
                    onlineLabel={`${build.environmentName}线上全量`}
                  />
                </div>
              ) : null}
            </SectionCard>
          </TabsContent>
          <TabsContent value="artifacts">
            <ArtifactTreePanel applicationSlug={module?.applicationSlug ?? ""} build={build} />
          </TabsContent>
        </Tabs>

        <aside className="grid min-w-0 gap-3">
          <SectionCard>
            <KeyValues
              items={[
                {
                  label: "构建状态",
                  value: <BuildStatusBadge className="bg-background" status={build.status} />,
                },
                { label: "线上状态", value: describeReleaseState(build, releaseState) },
                {
                  label: "环境",
                  value: (
                    <EnvironmentName
                      environmentId={build.environment}
                      fallback={build.environmentName}
                    />
                  ),
                },
                { label: "分支", value: build.branch },
                { label: "耗时", value: build.duration },
                {
                  label: "开始时间",
                  value: formatTime(build.startedAtRaw) || formatTime(build.createdAtRaw),
                },
                {
                  label: "触发",
                  value:
                    build.triggerType === "webhook"
                      ? "推送代码后自动构建"
                      : [creator, "手动构建"].filter(Boolean).join("，"),
                },
                { label: "运行时", value: build.runtimeVersion || "构建成功后才知道" },
                build.dependencyBuilds.length > 0 && {
                  label: "依赖",
                  value: (
                    <span className="flex flex-col gap-1">
                      {build.dependencyBuilds.map((dependency) => (
                        <span key={dependency.buildRecordId}>
                          {buildLink(
                            dependency.buildRecordId,
                            `${dependency.moduleName || dependency.moduleId} 构建 ${dependency.buildNumber}`,
                          )}
                        </span>
                      ))}
                    </span>
                  ),
                },
                Boolean(build.retryOfBuildId) && {
                  label: "重试自",
                  value: buildLink(build.retryOfBuildId, `构建 ${build.retryOfBuildNumber}`),
                },
              ]}
            />
          </SectionCard>

          <details className="group rounded-[22px] bg-card px-4 lg:px-5">
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-1.5 rounded-lg font-medium text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <ChevronRight
                aria-hidden="true"
                className="size-4 transition-transform group-open:rotate-90"
              />
              更多技术信息
            </summary>
            <KeyValues
              className="pb-5"
              items={[
                {
                  label: "仓库",
                  value: build.repositoryWebUrl ? (
                    <a
                      className={linkClass}
                      href={build.repositoryWebUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {build.repositoryFullName}
                    </a>
                  ) : (
                    build.repositoryFullName
                  ),
                },
                { label: "托管平台", value: repositoryProviderLabels[build.repositoryProvider] },
                {
                  label: "平台",
                  value: build.platforms
                    .map((platform) => buildPlatformLabels[platform as BuildPlatform] ?? platform)
                    .join("、"),
                },
                {
                  label: "包签名",
                  value: build.signingKeyId ? `已签名，${build.signingKeyId}` : "没有签名",
                },
                Boolean(build.providedCapabilities) && {
                  label: "提供能力",
                  value: build.providedCapabilities,
                },
                Boolean(build.requiredCapabilities) && {
                  label: "需要能力",
                  value: build.requiredCapabilities,
                },
                Boolean(buildAdapterId) && {
                  label: "适配器",
                  value: (
                    <Link
                      className={linkClass}
                      to={`/build-adapters/${encodeURIComponent(buildAdapterId)}`}
                    >
                      {adapterName}
                      {build.buildAdapterVersion === null
                        ? ""
                        : `，第 ${build.buildAdapterVersion} 版`}
                    </Link>
                  ),
                },
                Boolean(build.renderedDockerfileSha256) && {
                  label: "Dockerfile",
                  value: (
                    <code className="text-xs">{build.renderedDockerfileSha256.slice(0, 12)}</code>
                  ),
                },
                Boolean(build.ciPipelineUrl) && {
                  label: "GitLab CI",
                  value: (
                    <a
                      className={linkClass}
                      href={build.ciPipelineUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      打开 pipeline
                    </a>
                  ),
                },
                { label: "执行节点", value: build.workerId },
                { label: "完成时间", value: build.finishedAt },
                build.triggerId !== "-" && { label: "触发编号", value: build.triggerId },
                { label: "存储", value: getStorageConfigurationDisplayName(build) },
                { label: "产物地址", value: getArtifactBaseURL(build) },
              ]}
            />
          </details>
        </aside>
      </div>

      <BuildOperationDialogs getActiveFull={getActiveFull} operations={operations} />
    </PageFrame>
  );
}
