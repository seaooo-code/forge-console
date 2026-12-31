import type { EnvironmentCardTone, EnvironmentFormState, EnvironmentIcon } from "../types";

export const defaultForm: EnvironmentFormState = {
  allowTestPlans: false,
  protected: true,
  code: "",
  defaultUpdateMode: "next_launch",
  description: "",
  icon: "development",
  name: "",
  status: "healthy",
  storageConfigurationId: "",
  tone: "blue",
};

export const environmentIconOptions: Array<{ label: string; value: EnvironmentIcon }> = [
  { label: "开发", value: "development" },
  { label: "联调", value: "integration" },
  { label: "测试", value: "test" },
  { label: "验收", value: "acceptance" },
  { label: "预览", value: "preview" },
  { label: "预生产", value: "staging" },
  { label: "生产", value: "production" },
  { label: "沙箱", value: "sandbox" },
];

/** 按色相排列；颜色值在 index.css 的 data-env-tone 里。 */
export const toneOptions: Array<{ label: string; value: EnvironmentCardTone }> = [
  { label: "玫红", value: "rose" },
  { label: "橙色", value: "orange" },
  { label: "琥珀", value: "amber" },
  { label: "草绿", value: "lime" },
  { label: "绿色", value: "emerald" },
  { label: "青色", value: "teal" },
  { label: "天蓝", value: "sky" },
  { label: "蓝色", value: "blue" },
  { label: "靛蓝", value: "indigo" },
  { label: "紫色", value: "violet" },
  { label: "粉紫", value: "fuchsia" },
  { label: "灰色", value: "slate" },
];
