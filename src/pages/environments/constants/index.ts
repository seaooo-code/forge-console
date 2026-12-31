import type {
  EnvironmentCardTone,
  EnvironmentFormState,
  EnvironmentIcon,
  RuntimeEnvironment,
} from "../types";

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

export const environmentIconBadgeClass: Record<EnvironmentCardTone, string> = {
  amber: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  blue: "bg-blue-500/14 text-blue-700 dark:text-blue-300",
  emerald: "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300",
  rose: "bg-rose-500/14 text-rose-700 dark:text-rose-300",
  sky: "bg-sky-500/14 text-sky-700 dark:text-sky-300",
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

export const environmentStatusLabels: Record<RuntimeEnvironment["status"], string> = {
  gray: "灰度中",
  healthy: "正常",
};

export const toneOptions: Array<{
  label: string;
  swatchClass: string;
  value: EnvironmentCardTone;
}> = [
  { label: "蓝色", swatchClass: "bg-blue-500 dark:bg-blue-400", value: "blue" },
  { label: "天蓝", swatchClass: "bg-sky-500 dark:bg-sky-400", value: "sky" },
  { label: "绿色", swatchClass: "bg-emerald-500 dark:bg-emerald-400", value: "emerald" },
  { label: "琥珀", swatchClass: "bg-amber-500 dark:bg-amber-400", value: "amber" },
  { label: "玫红", swatchClass: "bg-rose-500 dark:bg-rose-400", value: "rose" },
];
