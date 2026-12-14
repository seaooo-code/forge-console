import type { APISchemas } from "@/api/client";

export type UpdateMode = APISchemas["ReleaseRecord"]["updateMode"];

/** 发布的生效方式，规则见 forge-server/docs/client-protocol.md 第 4 节。环境和发布两个页面共用。 */
export const updateModeOptions: Array<{ description: string; label: string; value: UpdateMode }> = [
  {
    description: "后台下载，用户下次冷启动时生效，不打断当前使用",
    label: "下次启动生效",
    value: "next_launch",
  },
  {
    description: "下载校验完成后立即重新加载，用于紧急修复",
    label: "立即生效",
    value: "immediate",
  },
];

export const updateModeLabels: Record<UpdateMode, string> = {
  immediate: "立即生效",
  next_launch: "下次启动生效",
};
