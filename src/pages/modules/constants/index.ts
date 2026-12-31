import type { BuildMode, BuildVariableFormState, ModuleFormState } from "../types";

export const buildModeLabels: Record<BuildMode, string> = {
  adapter: "构建适配器",
  dockerfile: "仓库里的 Dockerfile",
  gitlab_ci: "GitLab CI",
};

export const defaultForm: ModuleFormState = {
  applicationId: "",
  autoBuildBranches: "",
  autoBuildEnvironment: "",
  buildAdapterId: "",
  buildAdapterParams: {},
  buildContext: ".",
  buildMode: "dockerfile",
  buildVariables: [],
  ciArtifactPath: "dist",
  ciJob: "",
  connectionId: "",
  description: "",
  dockerfilePath: "Dockerfile",
  id: "",
  name: "",
  owner: "",
  ownerUserId: "",
  repository: null,
};

/** Radix Select 不接受空字符串作为选项值，“全部环境”用这个占位值映射到空字符串。 */
export const emptySelectValue = "__none__";

export const maxAutoBuildBranches = 20;

export const buildVariableKeyPattern = /^[A-Z][A-Z0-9_]{0,63}$/;

export const reservedBuildVariablePrefix = "FORGE_";

export const buildVariableSecretMask = "******";

export const defaultBuildVariableForm: BuildVariableFormState = {
  environmentCode: "",
  isSecret: false,
  key: "",
  value: "",
};

export const codeSourceProviderLabels = {
  github: "GitHub",
  gitlab: "GitLab",
} as const;
