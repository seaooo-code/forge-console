import type { APISchemas } from "@/api/client";
import type { PickedUser } from "@/components/common/UserPicker";
import type { BuildMode } from "@/types/build-adapters";
import type { BuildRunRecord } from "@/types/builds";
import type { ModuleRecord } from "@/types/modules";

export type {
  BuildAdapter,
  BuildAdapterParameter,
  BuildAdapterRenderPreview,
  BuildMode,
} from "@/types/build-adapters";

export type {
  ModuleApplicationOption,
  ModuleBuildConfig,
  ModuleKind,
  ModuleListFilters,
  ModuleListRequest,
  ModuleMutationInput,
  ModuleRecord,
  ModuleRepositoryBinding,
  ModuleSummary,
  ModulesSnapshot,
} from "@/types/modules";

export type CodeSourceConnection = APISchemas["CodeSourceConnection"];

export type CodeSourceProvider = CodeSourceConnection["provider"];

export type CodeSourceRepository = APISchemas["CodeSourceRepository"];

export type CodeSourceConnectionWebhook = APISchemas["CodeSourceConnectionWebhook"];

export type ModuleBuildVariable = APISchemas["BuildVariable"];

export type ModuleBuildVariableInput = APISchemas["BuildVariableUpsertRequest"];

/** 表单里已选中的仓库，编辑模式由模块记录回填，新建模式来自连接仓库搜索结果。 */
export type ModuleRepositorySelection = Pick<
  CodeSourceRepository,
  "connectionId" | "defaultBranch" | "externalRepositoryId" | "fullName" | "webUrl"
>;

/** 模块列表的一行。 */
export type ModuleRow = {
  /** 依赖它的模块数量，只有 Common 模块会大于 0。 */
  dependentCount: number;
  latestBuild: BuildRunRecord | undefined;
  module: ModuleRecord;
};

export type ModuleFormState = {
  applicationId: string;
  /** 自动构建的分支规则，多条用逗号隔开。 */
  autoBuildBranches: string;
  autoBuildEnvironment: string;
  buildAdapterId: string;
  /** 适配器参数值，key 为参数定义里的 key；其他构建方式提交时清空。 */
  buildAdapterParams: Record<string, string>;
  buildContext: string;
  buildMode: BuildMode;
  /** 只在新建模块时提交，随模块一起创建；编辑模块时构建变量走详情页的独立接口。 */
  buildVariables: BuildVariableFormState[];
  /** gitlab_ci 模式：job artifacts 里产物根目录的相对路径，默认 dist。 */
  ciArtifactPath: string;
  /** gitlab_ci 模式：产出构建产物的 CI job 名。 */
  ciJob: string;
  connectionId: string;
  description: string;
  dockerfilePath: string;
  id: string;
  name: string;
  owner: PickedUser;
  repository: ModuleRepositorySelection | null;
};

export type BuildVariableFormState = {
  environmentCode: string;
  isSecret: boolean;
  key: string;
  value: string;
};
