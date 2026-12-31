import type { BuildAdapterParameter } from "../types";

export const buildAdapterParameterKeyPattern = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;

/** 编辑过程中调用草稿预览的防抖时间。 */
export const buildAdapterPreviewDebounceMs = 600;

/** 后端渲染错误里 Dockerfile 模板的名称；辅助文件用其相对路径。 */
export const dockerfileTemplateName = "Dockerfile";

/** 辅助文件渲染后放到构建上下文的这个目录下。 */
export const buildAdapterFilesDir = ".forge";

// 与后端 domain 层的限制保持一致，前端提前提示，最终以后端校验为准。
export const maxBuildAdapterNameLength = 100;
export const maxBuildAdapterDescriptionLength = 2000;
export const maxBuildAdapterFiles = 20;
export const maxBuildAdapterFilePathLength = 255;
export const maxBuildAdapterParameters = 50;

export const emptyBuildAdapterParameter: BuildAdapterParameter = {
  default: "",
  description: "",
  key: "",
  label: "",
  required: false,
};

/** 新建适配器时的起点：能跑通的最简单写法。 */
export const starterDockerfileTemplate = `# syntax=docker/dockerfile:1
FROM node:20 AS build
WORKDIR /workspace
COPY . .
RUN npm ci && npm run build

FROM scratch
COPY --from=build /workspace/dist /dist`;

/** 模板上下文字段，内容对应后端 BuildAdapterRenderContext。 */
export const buildAdapterTemplateFields: Array<{ description: string; name: string }> = [
  { description: "模块 ID 和名称", name: ".Module.ID / .Module.Name" },
  { description: "构建环境的标识", name: ".Environment" },
  { description: "本次构建的分支和完整提交号", name: ".Branch / .CommitSHA" },
  { description: "构建的 ID", name: ".Build.ID" },
  { description: "构建号，每个模块从 1 开始", name: ".Build.Number" },
  { description: "构建开始时间，UTC 时区", name: ".Build.Time" },
  { description: "模块填写的参数，没填就用默认值", name: ".Params.名称" },
];

/** 模板可用函数白名单，内容对应后端 buildAdapterTemplateFuncs 与允许的内置函数。 */
export const buildAdapterTemplateFunctions: Array<{ description: string; usage: string }> = [
  { description: "值为空时使用默认值", usage: '{{ .Params.x | default "fallback" }}' },
  {
    description: "加上双引号，适合写在 JSON 数组里",
    usage: "{{ quote .Params.x }}",
  },
  { description: "把几个值连起来", usage: '{{ join "," .Params.a .Params.b }}' },
  { description: "转小写、转大写、去掉首尾空白", usage: "{{ lower .Branch }} / upper / trim" },
  { description: "替换文字", usage: '{{ .Branch | replace "/" "-" }}' },
  { description: "判断和比较，用在 if 里", usage: "and or not eq ne lt le gt ge" },
];
