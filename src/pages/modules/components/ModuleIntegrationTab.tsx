import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";

import { apiBaseUrl } from "@/api/client";
import { CopyableCode } from "@/components/common/CopyableCode";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";

import { connectionWebhookQueryKey, fetchConnectionWebhook } from "../api/modules-snapshot";
import type { ModuleRecord } from "../types";

/** 接入：推送后自动构建要配置的 Webhook，以及 GitLab CI 模块要加的任务。 */
export function ModuleIntegrationTab({ module }: { module: ModuleRecord }) {
  const isCI = module.buildConfig.buildMode === "gitlab_ci";
  return (
    <div className="grid items-start gap-3 lg:gap-4 xl:grid-cols-2">
      <WebhookCard module={module} />
      {isCI ? <CIConfigCard module={module} /> : null}
    </div>
  );
}

function WebhookCard({ module }: { module: ModuleRecord }) {
  const connectionId = module.codeSourceConnectionId;
  const isGitHub = module.repositoryProvider === "github";
  const { data: webhook, error } = useQuery({
    enabled: !isGitHub && connectionId !== "",
    queryFn: () => fetchConnectionWebhook(connectionId),
    queryKey: connectionWebhookQueryKey(connectionId),
    retry: false,
  });

  if (isGitHub) {
    return (
      <SectionCard title="推送时自动构建">
        <p className="m-0 flex items-start gap-2 text-sm">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
          已经由 GitHub App 统一接收推送，不用在仓库里单独配置。
        </p>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="推送时自动构建">
      {error ? <Alert variant="danger">{error.message}</Alert> : null}
      {webhook ? (
        <div className="space-y-4 text-sm">
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              打开 GitLab 项目 {module.repositoryFullName}，进入 Settings 里的 Webhooks，点 Add new
              webhook。
            </li>
            <li>填入下面的地址和密钥，只勾选 Push events，分支过滤保持全部分支。</li>
            <li>保存后点 Test 里的 Push events，检查能不能连通。</li>
          </ol>
          <div className="space-y-1.5">
            <div className="font-medium">地址</div>
            <CopyableCode label="地址" value={`${apiBaseUrl}${webhook.path}`} />
          </div>
          {webhook.secret ? (
            <div className="space-y-1.5">
              <div className="font-medium">密钥</div>
              <CopyableCode label="密钥" secret value={webhook.secret} />
            </div>
          ) : null}
          <p className="m-0 text-muted-foreground">
            GitLab 要能访问这个地址。同一个代码源下的项目都用这一组地址和密钥。
          </p>
        </div>
      ) : error ? null : (
        <div className="h-40 animate-pulse rounded-xl bg-background" />
      )}
    </SectionCard>
  );
}

/** 按模块配置的任务名和产物目录生成片段，不用对照文档手写。约定见后端 docs/gitlab-ci-build.md。 */
function CIConfigCard({ module }: { module: ModuleRecord }) {
  const job = module.buildConfig.ciJob || "forge_build";
  const artifactPath = (module.buildConfig.ciArtifactPath || "dist").replace(/\/+$/, "");
  const jobSnippet = [
    `${job}:`,
    "  rules:",
    "    - if: $FORGE_BUILD_ID",
    "  script:",
    "    # 产物写到下面的目录，含 forge.json 和平台目录",
    "    # 别执行 env、printenv，会把密钥变量打进日志",
    "    - bash scripts/forge/build.sh",
    "  artifacts:",
    "    paths:",
    `      - ${artifactPath}/`,
    "    expire_in: 1 day",
  ].join("\n");
  const excludeSnippet = [
    "  rules:",
    "    - if: $FORGE_BUILD_ID",
    "      when: never",
    "    - when: on_success",
  ].join("\n");

  return (
    <SectionCard title="GitLab CI 配置">
      <div className="space-y-4 text-sm">
        <div className="space-y-1.5">
          <p className="m-0">
            把这段加到仓库的 .gitlab-ci.yml。Forge 会触发 {job}，再从 {artifactPath} 目录取走产物。
          </p>
          <CopyableCode label="构建任务" multiline value={jobSnippet} />
        </div>
        <div className="space-y-1.5">
          <p className="m-0">给原有的任务加上这段，避免 Forge 触发时误跑通知、发布类任务。</p>
          <CopyableCode label="排除规则" multiline value={excludeSnippet} />
        </div>
        <p className="m-0 text-muted-foreground">
          代码源的令牌要有 api 权限，并且至少是项目的 Developer，否则触发时会报 403。
        </p>
      </div>
    </SectionCard>
  );
}
