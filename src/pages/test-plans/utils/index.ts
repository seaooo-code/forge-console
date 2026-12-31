import { formatTime } from "@/utils";

import type { TestPlanEventRecord } from "../api";
import { testPlanEventLabels } from "../constants";
import type { TestPlanMemberDraft } from "../types";

export const testPlanUserIdPattern = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * 解析批量粘贴的成员。按换行、逗号、分号和空白切分：
 * - 像 userId 的片段都是成员，所以「1001,1002」和每行一个都能识别；
 * - 一行里第一个不像 userId 的片段起，到行尾是这一行最后一个成员的备注，例如「1001 测试同学 A」；
 * - 一行以备注开头（前面没有 userId）时整行判为格式不对。
 * 重复的 userId 只保留第一次。返回成员和格式不对的行号（从 1 开始）。
 */
export function parseTestPlanMembers(text: string) {
  const members: TestPlanMemberDraft[] = [];
  const invalidLines: number[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((raw, index) => {
    const tokens = raw.split(/[\s,，;；]+/).filter(Boolean);
    if (tokens.length === 0) {
      return;
    }
    const noteStart = tokens.findIndex((token) => !testPlanUserIdPattern.test(token));
    const ids = noteStart === -1 ? tokens : tokens.slice(0, noteStart);
    if (ids.length === 0) {
      invalidLines.push(index + 1);
      return;
    }
    const note = noteStart === -1 ? "" : tokens.slice(noteStart).join(" ").slice(0, 64);
    ids.forEach((userId, position) => {
      if (seen.has(userId)) {
        return;
      }
      seen.add(userId);
      members.push({ note: position === ids.length - 1 ? note : "", userId });
    });
  });
  return { invalidLines, members };
}

/** 校验账号文本框，react-hook-form 的 validate 用。 */
export function validateTestPlanMembers(text: string) {
  const { invalidLines, members } = parseTestPlanMembers(text);
  if (invalidLines.length > 0) {
    return `第 ${invalidLines.join("、")} 行格式不对，账号只能用字母、数字和 . _ -`;
  }
  return members.length > 0 || "至少填一个账号";
}

/** 需求链接可以不填，填了必须是 http(s) 地址。 */
export function validateTestPlanLink(value: string) {
  return (
    !value.trim() || /^https?:\/\/\S+$/.test(value.trim()) || "链接要以 http:// 或 https:// 开头"
  );
}

/** 有效期还剩多久，例如「3 天后到期」「5 小时后到期」；已过期返回空字符串。 */
export function formatRemaining(expiresAt: string, now = Date.now()) {
  const remaining = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) {
    return "";
  }
  const hours = Math.floor(remaining / 3_600_000);
  return hours >= 24
    ? `${Math.round(remaining / 86_400_000)} 天后到期`
    : `${Math.max(hours, 1)} 小时后到期`;
}

export function expiresAtAfterDays(days: string) {
  return new Date(Date.now() + Number(days) * 24 * 3_600_000).toISOString();
}

/** 操作记录的一行说明：动作 + 关键字段。moduleNames 是模块 ID 到名称的映射。 */
export function describeTestPlanEvent(
  event: TestPlanEventRecord,
  moduleNames: Record<string, string>,
) {
  const detail = event.detail as Record<string, unknown>;
  const label = testPlanEventLabels[event.kind] ?? event.kind;
  const text = (key: string) => (typeof detail[key] === "string" ? (detail[key] as string) : "");
  const module = moduleNames[text("moduleId")] ?? text("moduleId");
  switch (event.kind) {
    case "item_set":
      return `${module} 改用 ${text("branch")} 分支`;
    case "item_deleted":
      return `移除了模块 ${module}`;
    case "item_followed":
      return `${module} 自动换到构建 ${String(detail.buildNumber ?? "")}`;
    case "member_added":
      return `添加了账号 ${text("userId")}`;
    case "member_removed":
      return `移出了账号 ${text("userId")}`;
    case "member_removed_by_conflict":
      return `账号 ${text("userId")} 换到了「${text("causedByTestPlanName")}」`;
    case "extended":
      return `到期时间改为 ${formatTime(text("expiresAt"))}`;
    default:
      return label;
  }
}
