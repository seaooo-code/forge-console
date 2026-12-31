import type { APISchemas } from "@/api/client";
import type { CommitDetail } from "@/types/commits";

import type { PaginationMeta, PaginationParams } from "./pagination";

export type BuildRunStatus = "canceled" | "failed" | "queued" | "running" | "success";

export type BuildTriggerType = APISchemas["BuildRecord"]["triggerType"];

/** 构建产物可包含的平台目录，取值与拉包接口的 `platform` 参数一致。 */
export type BuildPlatform = APISchemas["ArtifactManifestResponse"]["platform"];

export type BuildListStatusFilter = "" | APISchemas["BuildRecord"]["status"];

export type BuildListTriggerTypeFilter = "" | BuildTriggerType;

export type BuildListFilters = {
  applicationId: string;
  environment: string;
  moduleId: string;
  status: BuildListStatusFilter;
  triggerType: BuildListTriggerTypeFilter;
};

export type BuildListRequest = BuildListFilters & PaginationParams;

export type BuildRunRecord = {
  application: string;
  /** 所属应用 ID，用于按应用判断权限。 */
  applicationId: string;
  /** 所在环境是否受保护：发布还需要 release:protected。 */
  environmentProtected: boolean;
  artifact: string;
  branch: string;
  /** 适配器构建使用的适配器 id，Dockerfile 构建为空字符串。 */
  buildAdapterId: string;
  /** 适配器构建使用的适配器版本，Dockerfile 构建或渲染前为 null。 */
  buildAdapterVersion: number | null;
  /** 构建使用的提交；标题、作者和时间在构建成功时记录，旧构建为空。 */
  commit: CommitDetail;
  /** 完整 commit SHA，构建检出前为空字符串。 */
  commitSha: string;
  createdAt: string;
  createdAtRaw: string;
  /** 模块配置的默认分支，没配置时为空字符串。 */
  defaultBranch: string;
  /** 手动构建为控制台用户，webhook 构建为代码源连接创建人；历史构建或用户已删除时为 null。 */
  createdBy: APISchemas["UserSummary"] | null;
  duration: string;
  environment: string;
  id: string;
  module: string;
  moduleId: string;
  /** 模块内构建号，从 1 递增。 */
  number: number;
  operator: string;
  platforms: string[];
  /** gitlab_ci 构建在 GitLab 上创建的 pipeline 链接，其他构建或 pipeline 尚未创建时为空字符串。 */
  ciPipelineUrl: string;
  /** 适配器构建渲染出的 Dockerfile 的 sha256，Dockerfile 构建为空字符串。 */
  renderedDockerfileSha256: string;
  repositoryWebUrl: string;
  /** forge.json 中的运行时版本，构建成功前为空字符串。 */
  runtimeVersion: string;
  /** 签名该构建文件列表的密钥 id，未签名时为空字符串。 */
  signingKeyId: string;
  /** 打包时用到的 Common 构建；没有依赖或旧构建没记录时为空数组。 */
  dependencyBuilds: APISchemas["BuildDependency"][];
  /** forge.json 声明的能力和版本号，用于发布前检查 Common 与业务包是否兼容。 */
  provides: Record<string, number>;
  requires: Record<string, number>;
  /** forge.json 的能力声明，格式化成 "commonApi 3" 这样的文本，没有声明时为空字符串。 */
  providedCapabilities: string;
  requiredCapabilities: string;
  /** 重试来源构建，不是重试或来源已删除时为空字符串。 */
  retryOfBuildId: string;
  /** 重试来源的构建号，retryOfBuildId 为空时为 0。 */
  retryOfBuildNumber: number;
  startedAt: string;
  status: BuildRunStatus;
  triggerId: string;
  triggerType: BuildTriggerType;
  version: string;
};

export type BuildsSnapshot = {
  builds: BuildRunRecord[];
  pagination: PaginationMeta;
  summary: {
    canceled: number;
    failed: number;
    queued: number;
    running: number;
    success: number;
    total: number;
  };
};

export type BuildCreateFormState = {
  branch: string;
  environment: string;
  moduleId: string;
};

export type BuildCreateInput = BuildCreateFormState;

export type BuildCreateResult = {
  createdAt: string;
  id: string;
  number: number;
};
