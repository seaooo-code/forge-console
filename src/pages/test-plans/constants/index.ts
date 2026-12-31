import type { TestPlanEventRecord, TestPlanRecord } from "../api";

export const testPlanStatusLabels: Record<TestPlanRecord["status"], string> = {
  closed: "已关闭",
  expired: "已过期",
  open: "进行中",
};

export const testPlanItemModeLabels = {
  follow: "跟随最新构建",
  pinned: "固定一个构建",
} as const;

/** 新建和延长时可选的有效期（天），后端上限 30 天。 */
export const testPlanTtlDayOptions = ["3", "7", "14", "30"];

export const testPlanEventLabels: Record<TestPlanEventRecord["kind"], string> = {
  closed: "关闭了提测单",
  created: "新建了提测单",
  extended: "修改了有效期",
  item_deleted: "移除了模块",
  item_followed: "自动换到新构建",
  item_set: "修改了模块",
  member_added: "添加了账号",
  member_removed: "移出了账号",
  member_removed_by_conflict: "账号换到了其他提测单",
  updated: "修改了名称或链接",
};

/** 有模块在等分支第一次构建时，详情按这个间隔刷新，构建成功后自动显示新构建。 */
export const pendingBuildRefetchMs = 10_000;
