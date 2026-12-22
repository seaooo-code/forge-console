import { Card } from "@/components/ui/card";

import type { ModuleRecord } from "../types";
import { CopyableValue } from "./ModuleWebhookPanel";

/**
 * gitlab_ci 模块的接入说明：按模块配置的 CI job 和产物目录生成 .gitlab-ci.yml 片段，
 * 研发复制到业务仓库即可，不用对照文档手写 job 名和目录。契约见后端 docs/gitlab-ci-build.md。
 */
export function ModuleCIConfigPanel({ module }: { module: ModuleRecord }) {
  const config = module.buildConfig;
  if (config.buildMode !== "gitlab_ci") {
    return null;
  }
  const job = config.ciJob || "forge_build";
  const artifactPath = (config.ciArtifactPath || "dist").replace(/\/+$/, "");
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
    <Card className="gap-0 rounded-lg py-0">
      <div className="flex flex-col gap-1 px-4 pt-4">
        <div className="font-semibold text-foreground text-sm">GitLab CI 接入</div>
        <p className="m-0 text-muted-foreground text-xs">
          按当前配置生成的 .gitlab-ci.yml 片段。Forge 在构建分支上触发 pipeline，只取 job「{job}」的
          artifacts，从「{artifactPath}」目录读取产物。
        </p>
      </div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <CopyableValue label="1. 新增 Forge 构建 job" value={jobSnippet} multiline />
        <CopyableValue
          label="2. 给现有 job 加上这段 rules，避免 Forge 触发的 pipeline 误跑通知、发布类 job"
          value={excludeSnippet}
          multiline
        />
        <p className="m-0 text-muted-foreground text-xs leading-5">
          GitLab 连接的令牌需要 api scope，并且在项目上至少是 Developer 角色，否则触发 pipeline 会报
          403。YRN 业务仓库可以直接用后端仓库 docs/adapters/yrn-725/gitlab-ci/
          里的完整示例和构建脚本。
        </p>
      </div>
    </Card>
  );
}
