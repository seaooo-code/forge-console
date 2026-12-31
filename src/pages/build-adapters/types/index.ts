import type { APISchemas } from "@/api/client";
import type { BuildAdapterParameter } from "@/types/build-adapters";

export type {
  BuildAdapter,
  BuildAdapterParameter,
  BuildAdapterRenderError,
  BuildAdapterRenderPreview,
  BuildAdapterStatus,
} from "@/types/build-adapters";

export type BuildAdapterCreateRequest = APISchemas["BuildAdapterCreateRequest"];

export type BuildAdapterUpdateRequest = APISchemas["BuildAdapterUpdateRequest"];

export type BuildAdapterDraftPreviewRequest = APISchemas["BuildAdapterDraftRenderPreviewRequest"];

/** 辅助文件在表单里用数组维护，提交时再转成 {path: content}。 */
export type BuildAdapterFileFormState = {
  content: string;
  path: string;
};

/** 详情页上可以改的内容，改完一起保存成新的一版。 */
export type BuildAdapterDraft = {
  dockerfileTemplate: string;
  files: BuildAdapterFileFormState[];
  parameters: BuildAdapterParameter[];
};

export type BuildAdapterInfoFormState = {
  description: string;
  name: string;
  /** 新建时从哪个适配器复制。 */
  sourceId: string;
};

/** 预览用的模块和参数，不随适配器保存。 */
export type BuildAdapterPreviewFormState = {
  moduleId: string;
  params: Record<string, string>;
};

/** 步骤或文件里的错误：template 是 "Dockerfile" 或辅助文件路径，line 从 1 开始，0 表示未知。 */
export type BuildAdapterTemplateError = {
  line: number;
  message: string;
  template: string;
};
