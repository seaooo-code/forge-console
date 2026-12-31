import type { NotificationChannel } from "../api/notification-channels";
import type { ReleaseHealthPolicy } from "../api/release-health-policies";
import { applicationStatusCodeByLabel, notificationEvents } from "../constants";
import type {
  ApplicationFormState,
  ApplicationMutationInput,
  ApplicationOptions,
  ApplicationWithDetail,
  NotificationFormState,
  ReleaseHealthPolicyFormState,
} from "../types";

/** 应用表单的初值。新建时默认启用全部环境。 */
export function buildInitialForm(
  options: ApplicationOptions,
  source?: ApplicationWithDetail,
): ApplicationFormState {
  if (!source) {
    return {
      description: "",
      environments: options.environments.map((environment) => environment.value),
      name: "",
      owner: { id: "", name: "" },
      platforms: [],
      slug: "",
      status: "running",
    };
  }
  const { application, detail } = source;
  return {
    description: detail.description,
    environments: detail.environments.map((item) => item.environment),
    name: detail.name,
    owner: { id: detail.ownerUserId, name: detail.owner },
    platforms: application.platform
      .split("/")
      .map((item) => item.trim())
      .filter(Boolean),
    slug: detail.slug,
    status: applicationStatusCodeByLabel[application.status],
  };
}

export function buildApplicationInput(
  form: ApplicationFormState,
  options: ApplicationOptions,
): ApplicationMutationInput {
  return {
    description: form.description.trim(),
    // 按环境设置里的顺序提交，和勾选的先后无关。
    environments: options.environments
      .filter((environment) => form.environments.includes(environment.value))
      .map((environment) => ({ environment: environment.value })),
    name: form.name.trim(),
    ownerUserId: form.owner.id,
    platform: options.platforms
      .map((platform) => platform.value)
      .filter((platform) => form.platforms.includes(platform))
      .join(" / "),
    slug: form.slug.trim(),
    status: form.status,
  };
}

/** 通知表单的初值。新建时默认订阅全部事件并启用；地址和密钥不回显，留空表示沿用。 */
export function toNotificationFormState(channel?: NotificationChannel): NotificationFormState {
  return {
    enabled: channel?.enabled ?? true,
    events: channel?.events ?? notificationEvents.map((event) => event.id),
    name: channel?.name ?? "",
    secret: "",
    webhookUrl: "",
  };
}

/** 后端存 0-1 的小数，界面按百分比显示和填写，去掉浮点误差。 */
export const toPercent = (rate: number) => Number((rate * 100).toFixed(4));

export function toHealthPolicyFormState(policy: ReleaseHealthPolicy): ReleaseHealthPolicyFormState {
  return {
    autoStopGray: policy.autoStopGray,
    enabled: policy.enabled,
    maxFailurePercent: toPercent(policy.maxFailureRate),
    minDeltaPercent: toPercent(policy.minDelta),
    minUsers: policy.minUsers,
    windowMinutes: policy.windowMinutes,
  };
}

/** 一句话说明这个环境的检查规则。 */
export function describeHealthPolicy(policy: ReleaseHealthPolicy) {
  if (!policy.enabled) return "没有开启";
  const maxFailure = toPercent(policy.maxFailureRate);
  const minDelta = toPercent(policy.minDelta);
  return `启动失败率超过 ${maxFailure}%${
    policy.autoStopGray
      ? `，灰度又比全量高出 ${minDelta}% 时，自动停止灰度`
      : " 时标记为异常，不自动停止"
  }`;
}
