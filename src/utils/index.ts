import { format, formatDistanceToNowStrict } from "date-fns";
import { zhCN } from "date-fns/locale";

import type { BuildRunRecord } from "@/types/builds";
import type { CommitDetail } from "@/types/commits";
import type { BuildReleaseFormState, BuildReleaseInput } from "@/types/releases";

/** 是否包含换行等控制字符；构建适配器参数值和默认值都不允许，与后端校验一致。 */
export function hasControlCharacter(value: string) {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** 拼出 CommitDetail。GitHub 和 GitLab 的提交页都是 {web}/commit/{sha}。 */
export function toCommitDetail({
  authorName,
  committedAt,
  repositoryWebUrl,
  sha,
  title,
}: {
  authorName?: string;
  committedAt?: string;
  repositoryWebUrl?: string;
  sha?: string;
  title?: string;
}): CommitDetail {
  const commitSha = sha?.trim() ?? "";
  const web = repositoryWebUrl?.trim().replace(/\/+$/, "") ?? "";
  return {
    authorName: authorName?.trim() ?? "",
    committedAt: committedAt?.trim() ?? "",
    sha: commitSha,
    title: title?.trim() ?? "",
    url: commitSha && web ? `${web}/commit/${encodeURIComponent(commitSha)}` : "",
  };
}

/**
 * 是否是可以发全量的主线分支：模块默认分支、main、master，或 release/、release- 开头的分支。
 * 功能分支一般先合入主线再发全量，发布时据此提醒，不拦截。
 */
export function isMainlineBranch(branch: string, defaultBranch: string) {
  const name = branch.trim();
  if (!name) return true;
  return (
    name === defaultBranch.trim() ||
    name === "main" ||
    name === "master" ||
    /^release[/-]/.test(name)
  );
}

/** 放量计划的取值范围，与 forge-server 的 domain.ValidateReleaseRollout 一致。 */
export const releaseRolloutLimits = {
  maxIntervalMinutes: 1440,
  maxSteps: 10,
  minIntervalMinutes: 5,
  minSteps: 2,
} as const;

/** 解析逗号或空格分隔的放量比例；格式不对、不递增或超出 1 到 99 时返回错误说明。 */
export function parseReleaseRolloutSteps(text: string): { error: string } | { steps: number[] } {
  const parts = text.split(/[\s,，]+/).filter(Boolean);
  const steps = parts.map(Number);
  if (parts.length === 0 || steps.some((step) => !Number.isInteger(step))) {
    return { error: "请填写整数比例，用逗号分隔，例如 1, 10, 50" };
  }
  if (
    steps.length < releaseRolloutLimits.minSteps ||
    steps.length > releaseRolloutLimits.maxSteps
  ) {
    return {
      error: `放量计划需要 ${releaseRolloutLimits.minSteps} 到 ${releaseRolloutLimits.maxSteps} 步`,
    };
  }
  if (steps.some((step) => step < 1 || step > 99)) {
    return { error: "每一步的比例要在 1 到 99 之间，转全量由人确认" };
  }
  if (steps.some((step, index) => index > 0 && step <= steps[index - 1])) {
    return { error: "比例要从小到大递增" };
  }
  return { steps };
}

/** 把发布表单转成创建发布的请求：开启放量时，灰度初始比例取计划的第一步。 */
export function toBuildReleaseInput(
  buildRecordId: string,
  form: BuildReleaseFormState,
): BuildReleaseInput {
  const input: BuildReleaseInput = {
    buildRecordId,
    channel: form.channel,
    grayPercentage: form.grayPercentage,
    releaseType: form.releaseType,
    updateMode: form.updateMode,
  };
  if (form.releaseType !== "gray" || !form.rolloutEnabled) {
    return input;
  }
  const parsed = parseReleaseRolloutSteps(form.rolloutSteps);
  if ("error" in parsed) {
    return input;
  }
  return {
    ...input,
    grayPercentage: parsed.steps[0],
    rollout: { intervalMinutes: form.rolloutIntervalMinutes, steps: parsed.steps },
  };
}

/** 发布表单里放量和生效方式字段的默认值。 */
export const defaultReleaseRolloutForm = {
  updateMode: "",
  rolloutEnabled: false,
  rolloutIntervalMinutes: 30,
  rolloutSteps: "1, 10, 50",
} as const;

/** 每个「模块 × 环境」最近一次构建如果失败了，就列出来。取消的构建不算结果，往前看一次。 */
export function latestFailedBuilds(builds: BuildRunRecord[]) {
  const latest = new Map<string, BuildRunRecord>();
  for (const build of builds) {
    if (build.status === "canceled") continue;
    const key = `${build.moduleId}::${build.environment}`;
    const known = latest.get(key);
    if (!known || build.number > known.number) latest.set(key, build);
  }
  return [...latest.values()].filter((build) => build.status === "failed");
}

/** 「3 小时前」；没有时间或时间无效时返回空字符串。 */
export function relativeTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNowStrict(date, { addSuffix: true, locale: zhCN });
}

/** 「12 月 31 日 07:07」，不是今年时带年份；没有时间或时间无效时返回空字符串。 */
export function formatTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return format(date, isThisYear ? "M 月 d 日 HH:mm" : "yyyy 年 M 月 d 日 HH:mm");
}
