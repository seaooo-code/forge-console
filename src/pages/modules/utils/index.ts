import { format, isValid, parseISO } from "date-fns";
import { updateModule } from "../api/modules-snapshot";
import {
  buildVariableKeyPattern,
  defaultForm,
  defaultModuleBuildConfig,
  maxAutoBuildBranches,
  reservedBuildVariablePrefix,
} from "../constants";
import type {
  BuildAdapter,
  ModuleBuildConfig,
  ModuleFormState,
  ModuleMutationInput,
  ModuleRecord,
} from "../types";

export function formatCommonModule(module: ModuleRecord) {
  if (module.kind === "Common") {
    return "-";
  }

  return module.commonModuleName || module.commonModuleId || "-";
}

export async function updateExistingModule(
  moduleId: string | undefined,
  input: ModuleMutationInput,
) {
  if (!moduleId) {
    throw new Error("Module id is required");
  }

  return updateModule(moduleId, input);
}

export function buildInitialForm(
  moduleRecord?: ModuleRecord,
  fallbackApplicationId = "",
  fallbackConnectionId = "",
): ModuleFormState {
  if (!moduleRecord) {
    return {
      ...defaultForm,
      applicationId: fallbackApplicationId,
      buildConfig: { ...defaultModuleBuildConfig, autoBuildBranches: [], buildAdapterParams: {} },
      buildVariables: [],
      connectionId: fallbackConnectionId,
    };
  }

  const { buildConfig } = moduleRecord;

  return {
    applicationId: moduleRecord.applicationId,
    buildConfig: {
      autoBuildBranches: (buildConfig.autoBuildBranches ?? []).map((value) => ({ value })),
      autoBuildEnvironment: buildConfig.autoBuildEnvironment ?? "",
      buildAdapterId: buildConfig.buildAdapterId ?? "",
      buildAdapterParams: { ...(buildConfig.buildAdapterParams ?? {}) },
      buildContext: buildConfig.buildContext || defaultModuleBuildConfig.buildContext,
      buildMode: buildConfig.buildMode ?? "dockerfile",
      ciArtifactPath: buildConfig.ciArtifactPath || defaultModuleBuildConfig.ciArtifactPath,
      ciJob: buildConfig.ciJob ?? "",
      dockerfilePath: buildConfig.dockerfilePath || defaultModuleBuildConfig.dockerfilePath,
    },
    buildVariables: [],
    commonModuleId: moduleRecord.commonModuleId ?? "",
    connectionId: moduleRecord.codeSourceConnectionId,
    description: moduleRecord.description,
    id: moduleRecord.id,
    kind: moduleRecord.kind,
    name: moduleRecord.name,
    owner: moduleRecord.owner,
    ownerAvatarUrl: moduleRecord.ownerAvatarUrl ?? "",
    ownerEmail: moduleRecord.ownerEmail ?? "",
    ownerUserId: moduleRecord.ownerUserId,
    repository: {
      connectionId: moduleRecord.codeSourceConnectionId,
      defaultBranch: moduleRecord.defaultBranch,
      externalRepositoryId: moduleRecord.repositoryId,
      fullName: moduleRecord.repositoryFullName,
      webUrl: moduleRecord.repositoryWebUrl,
    },
  };
}

/**
 * adapter 为当前选中的构建适配器：参数只保留它声明过的 key 且去掉空值（后端拒绝未声明的参数）。
 * dockerfile 模式不能带适配器字段，提交时整体清掉；只有 gitlab_ci 模式才带 CI 字段。
 */
export function buildModuleInput(
  form: ModuleFormState,
  adapter?: BuildAdapter,
): ModuleMutationInput {
  const { buildConfig } = form;
  const autoBuildBranches = [
    ...new Set(buildConfig.autoBuildBranches.map((branch) => branch.value.trim()).filter(Boolean)),
  ];
  const isAdapterMode = buildConfig.buildMode === "adapter";
  const isCIMode = buildConfig.buildMode === "gitlab_ci";

  return {
    applicationId: form.applicationId,
    buildConfig: {
      autoBuildBranches,
      autoBuildEnvironment: buildConfig.autoBuildEnvironment,
      buildAdapterId: isAdapterMode ? buildConfig.buildAdapterId : undefined,
      buildAdapterParams: isAdapterMode
        ? pickAdapterParams(buildConfig.buildAdapterParams, adapter)
        : undefined,
      buildContext: buildConfig.buildContext.trim(),
      buildMode: buildConfig.buildMode,
      ciArtifactPath: isCIMode ? buildConfig.ciArtifactPath.trim() : undefined,
      ciJob: isCIMode ? buildConfig.ciJob.trim() : undefined,
      dockerfilePath: buildConfig.dockerfilePath.trim(),
    },
    buildVariables: form.buildVariables.length
      ? form.buildVariables.map((variable) => ({
          environmentCode: variable.environmentCode,
          isSecret: variable.isSecret,
          key: variable.key.trim(),
          value: variable.value,
        }))
      : undefined,
    commonModuleId: form.kind === "Feature" ? form.commonModuleId.trim() : undefined,
    description: form.description.trim(),
    id: form.id.trim(),
    kind: form.kind,
    name: form.name.trim(),
    ownerUserId: form.ownerUserId.trim(),
    repository: {
      connectionId: form.repository?.connectionId ?? "",
      externalRepositoryId: form.repository?.externalRepositoryId ?? "",
    },
  };
}

export function validateModuleInput(input: ModuleMutationInput) {
  if (!input.id) {
    return "请填写模块 ID";
  }

  if (/\s/.test(input.id)) {
    return "模块 ID 不能包含空格";
  }

  if (!input.name) {
    return "请填写模块名称";
  }

  if (!input.applicationId) {
    return "请选择关联应用";
  }

  if (input.kind === "Feature" && !input.commonModuleId) {
    return "请选择当前应用的通用模块";
  }

  if (!input.ownerUserId) {
    return "请从搜索结果中选择负责人";
  }

  if (!input.repository.connectionId) {
    return "请选择代码源连接";
  }

  if (!input.repository.externalRepositoryId) {
    return "请从搜索结果中选择仓库";
  }

  return validateBuildConfig(input.buildConfig ?? {});
}

export function pickAdapterParams(
  values: Record<string, string> | undefined,
  adapter: BuildAdapter | undefined,
): Record<string, string> {
  const declared =
    adapter?.parameters.map((parameter) => parameter.key) ?? Object.keys(values ?? {});
  return Object.fromEntries(
    declared
      .map((key) => [key, values?.[key]?.trim() ?? ""] as const)
      .filter(([, value]) => value !== ""),
  );
}

function validateBuildConfig(config: ModuleBuildConfig) {
  const dockerfilePath = config.dockerfilePath ?? "";
  const buildContext = config.buildContext ?? "";

  if (config.buildMode === "adapter" && !config.buildAdapterId) {
    return "请选择构建适配器";
  }

  const ciJob = config.ciJob ?? "";
  const ciArtifactPath = config.ciArtifactPath ?? "";
  if (config.buildMode === "gitlab_ci" && !ciJob) {
    return "请填写 CI job 名";
  }
  if (config.buildMode === "gitlab_ci" && (ciJob.length > 255 || /[\r\n]/.test(ciJob))) {
    return "CI job 名不能超过 255 个字符，也不能包含换行";
  }

  // 适配器和 GitLab CI 模式不使用 Dockerfile 路径，留空时后端回填默认值。
  if (config.buildMode === "dockerfile" && !dockerfilePath) {
    return "请填写 Dockerfile 路径";
  }

  for (const [label, value] of [
    ["Dockerfile 路径", dockerfilePath],
    ["构建上下文", buildContext],
    ["产物目录", ciArtifactPath],
  ] as const) {
    if (
      value.length > 255 ||
      value.startsWith("/") ||
      value.includes("\\") ||
      value.split("/").includes("..")
    ) {
      return `${label}必须是仓库内的相对路径，不能以 / 开头或包含 ..`;
    }
  }

  const branches = config.autoBuildBranches ?? [];
  if (branches.length > maxAutoBuildBranches) {
    return `自动构建分支最多 ${maxAutoBuildBranches} 条`;
  }

  if (branches.some((branch) => !isBalancedGlob(branch))) {
    return "自动构建分支 glob 格式无效，请检查 [ ] 是否成对";
  }

  if (branches.length > 0 && !config.autoBuildEnvironment) {
    return "填写了自动构建分支时，请选择自动构建环境";
  }

  return "";
}

/** 后端用 Go path.Match 校验 glob，这里只拦截最常见的括号不成对问题，其余以后端为准。 */
function isBalancedGlob(pattern: string) {
  let inClass = false;
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === "\\") {
      index += 1;
    } else if (char === "[") {
      if (inClass) {
        return false;
      }
      inClass = true;
    } else if (char === "]" && inClass) {
      inClass = false;
    }
  }

  return !inClass && !pattern.endsWith("\\");
}

export function formatDateTime(value: string | undefined) {
  if (!value) {
    return "-";
  }

  const date = parseISO(value);
  return isValid(date) ? format(date, "yyyy-MM-dd HH:mm:ss") : value;
}

/**
 * 解析批量粘贴的构建变量，格式同 .env：每行 KEY=VALUE，# 开头的行和空行忽略，
 * 可选的 export 前缀会去掉，值两端成对的单引号或双引号会去掉。重复的 key 以最后一行为准。
 * 返回变量和格式不对的行（行号从 1 开始，附原因）。
 */
export function parseBuildVariablesText(text: string) {
  const variables = new Map<string, string>();
  const invalid: { line: number; reason: string }[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) {
      return;
    }
    const body = line.startsWith("export ") ? line.slice(7).trim() : line;
    const separator = body.indexOf("=");
    if (separator <= 0) {
      invalid.push({ line: index + 1, reason: "缺少 =" });
      return;
    }
    const key = body.slice(0, separator).trim();
    let value = body.slice(separator + 1).trim();
    if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.at(-1) === value[0]) {
      value = value.slice(1, -1);
    }
    if (!buildVariableKeyPattern.test(key)) {
      invalid.push({ line: index + 1, reason: "key 需以大写字母开头，只含大写字母、数字和下划线" });
      return;
    }
    if (key.startsWith(reservedBuildVariablePrefix)) {
      invalid.push({ line: index + 1, reason: `${reservedBuildVariablePrefix} 前缀由平台保留` });
      return;
    }
    variables.set(key, value);
  });
  return { invalid, variables: [...variables].map(([key, value]) => ({ key, value })) };
}
