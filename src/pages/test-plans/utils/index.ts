import type { TestPlanEventRecord } from "../api";
import { testPlanEventLabels } from "../constants";
import type { TestPlanMemberDraft } from "../types";

const testPlanUserIdPattern = /^[A-Za-z0-9._-]{1,64}$/;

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

export function formatDateTime(value: string) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(date);
}

/** 有效期还剩多久，例如「剩 3 天」「剩 5 小时」；已过期返回空字符串。 */
export function formatRemaining(expiresAt: string, now = Date.now()) {
  const remaining = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) {
    return "";
  }
  const hours = Math.floor(remaining / 3_600_000);
  return hours >= 24
    ? `剩 ${Math.round(remaining / 86_400_000)} 天`
    : `剩 ${Math.max(hours, 1)} 小时`;
}

export function expiresAtAfterDays(days: string) {
  return new Date(Date.now() + Number(days) * 24 * 3_600_000).toISOString();
}

export function shortSha(sha: string) {
  return sha.slice(0, 8);
}

/** 操作记录的一行说明：动作 + 关键字段。 */
export function describeTestPlanEvent(event: TestPlanEventRecord) {
  const detail = event.detail as Record<string, unknown>;
  const label = testPlanEventLabels[event.kind] ?? event.kind;
  const text = (key: string) => (typeof detail[key] === "string" ? (detail[key] as string) : "");
  switch (event.kind) {
    case "item_set":
      return `${label}：${text("moduleId")} · ${text("branch")}`;
    case "item_deleted":
      return `${label}：${text("moduleId")}`;
    case "item_followed":
      return `${label}：${text("moduleId")} · ${text("branch")} #${String(detail.buildNumber ?? "")}`;
    case "member_added":
    case "member_removed":
      return `${label}：${text("userId")}`;
    case "member_removed_by_conflict":
      return `${label}：${text("userId")} 加入了「${text("causedByTestPlanName")}」`;
    case "extended":
      return `${label}：${formatDateTime(text("expiresAt"))}`;
    default:
      return label;
  }
}
