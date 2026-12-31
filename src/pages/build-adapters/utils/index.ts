import { BuildAdapterAPIError } from "@/api/build-adapters";
import { hasControlCharacter } from "@/utils";

import { buildAdapterParameterKeyPattern, maxBuildAdapterFilePathLength } from "../constants";
import type {
  BuildAdapter,
  BuildAdapterDraft,
  BuildAdapterDraftPreviewRequest,
  BuildAdapterFileFormState,
  BuildAdapterPreviewFormState,
  BuildAdapterTemplateError,
  BuildAdapterUpdateRequest,
} from "../types";

export function buildAdapterToDraft(adapter: BuildAdapter): BuildAdapterDraft {
  return {
    dockerfileTemplate: adapter.dockerfileTemplate,
    files: Object.keys(adapter.files)
      .sort()
      .map((path) => ({ content: adapter.files[path], path })),
    parameters: adapter.parameters,
  };
}

function filesToRecord(files: BuildAdapterFileFormState[]): Record<string, string> {
  return Object.fromEntries(files.map((file) => [file.path, file.content]));
}

/** 只提交和已保存版本不同的字段；files、parameters 一旦提交就整体替换。 */
export function buildUpdatePayload(
  draft: BuildAdapterDraft,
  adapter: BuildAdapter,
): BuildAdapterUpdateRequest {
  const saved = buildAdapterToDraft(adapter);
  const files = [...draft.files].sort((a, b) => (a.path < b.path ? -1 : 1));
  const payload: BuildAdapterUpdateRequest = {};
  if (draft.dockerfileTemplate !== saved.dockerfileTemplate) {
    payload.dockerfileTemplate = draft.dockerfileTemplate;
  }
  if (JSON.stringify(files) !== JSON.stringify(saved.files)) {
    payload.files = filesToRecord(files);
  }
  if (JSON.stringify(draft.parameters) !== JSON.stringify(saved.parameters)) {
    payload.parameters = draft.parameters;
  }
  return payload;
}

/** 只有填写了示例参数时才带 params，否则选了模块时后端使用模块已保存的参数。 */
export function buildDraftPreviewPayload(
  draft: BuildAdapterDraft,
  preview: BuildAdapterPreviewFormState,
): BuildAdapterDraftPreviewRequest {
  const params = Object.fromEntries(
    draft.parameters
      .map((parameter) => [parameter.key, preview.params[parameter.key]?.trim() ?? ""] as const)
      .filter(([, value]) => value !== ""),
  );

  return {
    dockerfileTemplate: draft.dockerfileTemplate,
    files: filesToRecord(draft.files),
    moduleId: preview.moduleId || undefined,
    parameters: draft.parameters,
    params: Object.keys(params).length > 0 ? params : undefined,
  };
}

/** 与后端 IsValidBuildAdapterFilePath 一致：规范化的相对路径，不含 ..、反斜杠或控制字符。 */
export function validateBuildAdapterFilePath(value: string): string | true {
  const path = value.trim();
  if (!path) {
    return "请填写文件名";
  }
  if (path.length > maxBuildAdapterFilePathLength) {
    return `文件名最多 ${maxBuildAdapterFilePathLength} 个字符`;
  }
  if (path.startsWith("/") || path.includes("\\") || hasControlCharacter(path)) {
    return "不能以 / 开头，也不能有反斜杠";
  }
  const segments = path.split("/");
  if (segments.includes("..")) {
    return "不能包含 ..";
  }
  if (segments.some((segment) => segment === "" || segment === ".")) {
    return "目录名不能为空，也不能以 / 结尾";
  }
  return true;
}

export function validateBuildAdapterParameterKey(value: string): string | true {
  const key = value.trim();
  if (!key) {
    return "请填写名称";
  }
  return buildAdapterParameterKeyPattern.test(key)
    ? true
    : "要以字母开头，只能用字母、数字和下划线，最多 64 个";
}

/** 从保存失败的错误中取出模板与行号，用于标在编辑框旁边。 */
export function getSaveTemplateError(error: unknown): BuildAdapterTemplateError | null {
  if (!(error instanceof BuildAdapterAPIError) || error.status !== 400 || !error.template) {
    return null;
  }
  // 后端 error 字段形如 "Dockerfile 第 3 行：xxx"，模板与行号已单独展示，这里去掉前缀。
  const prefix = error.line > 0 ? `${error.template} 第 ${error.line} 行：` : `${error.template}：`;
  return {
    line: error.line,
    message: error.message.startsWith(prefix) ? error.message.slice(prefix.length) : error.message,
    template: error.template,
  };
}

export function formatTemplateLocation(
  error: Pick<BuildAdapterTemplateError, "line" | "template">,
) {
  const template = error.template || "参数";
  return error.line > 0 ? `${template} 第 ${error.line} 行` : template;
}
