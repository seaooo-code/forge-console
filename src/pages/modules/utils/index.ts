import {
  buildVariableKeyPattern,
  defaultForm,
  maxAutoBuildBranches,
  reservedBuildVariablePrefix,
} from "../constants";
import type { BuildAdapter, ModuleFormState, ModuleMutationInput, ModuleRecord } from "../types";

export function buildInitialForm(
  module: ModuleRecord | undefined,
  defaults: Partial<ModuleFormState>,
): ModuleFormState {
  if (!module) return { ...defaultForm, ...defaults };
  const { buildConfig } = module;

  return {
    applicationId: module.applicationId,
    autoBuildBranches: (buildConfig.autoBuildBranches ?? []).join(", "),
    autoBuildEnvironment: buildConfig.autoBuildEnvironment ?? "",
    buildAdapterId: buildConfig.buildAdapterId ?? "",
    buildAdapterParams: { ...buildConfig.buildAdapterParams },
    buildContext: buildConfig.buildContext || defaultForm.buildContext,
    buildMode: buildConfig.buildMode ?? defaultForm.buildMode,
    buildVariables: [],
    ciArtifactPath: buildConfig.ciArtifactPath || defaultForm.ciArtifactPath,
    ciJob: buildConfig.ciJob ?? "",
    connectionId: module.codeSourceConnectionId,
    description: module.description,
    dockerfilePath: buildConfig.dockerfilePath || defaultForm.dockerfilePath,
    id: module.id,
    name: module.name,
    owner: module.owner,
    ownerUserId: module.ownerUserId,
    repository: {
      connectionId: module.codeSourceConnectionId,
      defaultBranch: module.defaultBranch,
      externalRepositoryId: module.repositoryId,
      fullName: module.repositoryFullName,
      webUrl: module.repositoryWebUrl,
    },
  };
}

/** 拆开逗号、空格或换行隔开的分支规则，去掉重复的。 */
export const parseBranchRules = (text: string) => [
  ...new Set(text.split(/[,，、\s]+/).filter(Boolean)),
];

/**
 * adapter 为当前选中的构建适配器：参数只保留它声明过的 key 且去掉空值（后端拒绝未声明的参数）。
 * 只有对应的构建方式才带适配器或 CI 字段。
 * commonModuleId 为空表示这个模块自己就是应用的通用模块。
 */
export function buildModuleInput(
  form: ModuleFormState,
  commonModuleId: string,
  adapter?: BuildAdapter,
): ModuleMutationInput {
  const isAdapterMode = form.buildMode === "adapter";
  const isCIMode = form.buildMode === "gitlab_ci";
  const autoBuildBranches = parseBranchRules(form.autoBuildBranches);

  return {
    applicationId: form.applicationId,
    buildConfig: {
      autoBuildBranches,
      autoBuildEnvironment: autoBuildBranches.length ? form.autoBuildEnvironment : "",
      buildAdapterId: isAdapterMode ? form.buildAdapterId : undefined,
      buildAdapterParams: isAdapterMode
        ? pickAdapterParams(form.buildAdapterParams, adapter)
        : undefined,
      buildContext: form.buildContext.trim(),
      buildMode: form.buildMode,
      ciArtifactPath: isCIMode ? form.ciArtifactPath.trim() : undefined,
      ciJob: isCIMode ? form.ciJob.trim() : undefined,
      dockerfilePath: form.dockerfilePath.trim(),
    },
    buildVariables: form.buildVariables.length ? form.buildVariables : undefined,
    commonModuleId: commonModuleId || undefined,
    description: form.description.trim(),
    id: form.id.trim(),
    kind: commonModuleId ? "Feature" : "Common",
    name: form.name.trim(),
    ownerUserId: form.ownerUserId,
    repository: {
      connectionId: form.repository?.connectionId ?? "",
      externalRepositoryId: form.repository?.externalRepositoryId ?? "",
    },
  };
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

/** 仓库内的相对路径，用作 React Hook Form 的 validate。 */
export const validateRepositoryPath = (value: string) => {
  const path = value.trim();
  return path.length > 255 ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.split("/").includes("..")
    ? "写仓库里的相对路径，不能以 / 开头，也不能包含 .."
    : true;
};

export const validateBranchRules = (value: string) => {
  const rules = parseBranchRules(value);
  if (rules.length > maxAutoBuildBranches) return `最多写 ${maxAutoBuildBranches} 条`;
  return rules.every(isBalancedGlob) || "分支规则写错了，请检查 [ ] 是否成对";
};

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
      invalid.push({
        line: index + 1,
        reason: "名称要以大写字母开头，只能用大写字母、数字和下划线",
      });
      return;
    }
    if (key.startsWith(reservedBuildVariablePrefix)) {
      invalid.push({
        line: index + 1,
        reason: `${reservedBuildVariablePrefix} 开头的名称留给平台使用`,
      });
      return;
    }
    variables.set(key, value);
  });
  return { invalid, variables: [...variables].map(([key, value]) => ({ key, value })) };
}
