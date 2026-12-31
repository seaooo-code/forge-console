import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";
import type { BuildReleaseInput } from "@/types/releases";

type ReleaseDetailAPIResponse = APISchemas["ReleaseDetailResponse"];
type ReleaseConflictPayload = APISchemas["ReleaseConflictErrorResponse"];

export class ReleaseAPIError extends Error {
  readonly payload?: APIErrorPayload;
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload) {
    super(getReleaseAPIErrorMessage(path, status, payload));
    this.name = "ReleaseAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new ReleaseAPIError(path, status, payload),
);

/** 创建发布，返回发布 ID 和格式化后的创建时间，调用方据此打开发布详情。 */
export async function createBuildRelease(
  input: BuildReleaseInput,
): Promise<{ createdAt: string; id: string }> {
  const payload = await fetchJSON<ReleaseDetailAPIResponse>("/api/v1/releases", {
    body: JSON.stringify({
      buildRecordId: input.buildRecordId,
      channel: input.channel,
      grayPercentage: input.releaseType === "gray" ? input.grayPercentage : 0,
      grayStrategy: input.releaseType === "gray" ? "percentage" : "",
      releaseType: input.releaseType,
      rollout: input.releaseType === "gray" ? input.rollout : undefined,
      updateMode: input.updateMode,
    }),
    method: "POST",
  });

  return { createdAt: formatRecordNumber(payload.release.createdAt), id: payload.release.id };
}

/** 查某个账号按灰度和全量规则会命中哪条发布；没有可用的发布时返回 null。不包含提测单。 */
export async function resolveReleaseRoute(query: {
  environment: string;
  moduleId: string;
  runtimeVersion: string;
  userId: string;
}): Promise<APISchemas["ReleaseRoute"] | null> {
  try {
    const payload = await fetchJSON<APISchemas["ReleaseResolveResponse"]>(
      `/api/v1/releases/resolve?${new URLSearchParams(query).toString()}`,
    );
    return payload.route;
  } catch (error) {
    if (error instanceof ReleaseAPIError && error.status === 404) return null;
    throw error;
  }
}

const releaseAPIErrorMessages: Record<string, string> = {
  "build record not found": "构建记录不存在",
  forbidden: "当前账号无权限执行此操作",
  "internal server error": "服务端内部错误，请稍后重试",
  "invalid release request": "发布参数无效，请确认构建状态、发布类型和灰度配置",
  "invalid release rollout":
    "放量计划无效：比例要从小到大、在 1 到 99 之间，2 到 10 步，每步观察 5 到 1440 分钟",
  "release rollout conflict": "放量计划当前状态不允许这个操作，或灰度已经失效，请刷新后重试",
  "release rollout not found": "这条发布没有放量计划",
  "release already active": "该构建已是当前发布目标的生效版本，没有新的路由变化",
  "release build unsigned": "应用要求只发布已签名的构建，这个构建没有签名，请重新构建后再发布",
  "release channel not found": "发布渠道不存在，可能已被删除，请刷新后重试",
  "release not active": "这条发布已经失效",
  "release rollback unavailable": "没有可以回滚的上一次全量发布",
  "release route not found": "发布路由不存在",
  "release service unavailable": "发布服务暂不可用",
};

/**
 * 把发布能力冲突（409 release capability conflict）转成可读文案，例如
 * "与 common #12（全量）不兼容：commonApi 需要 ≥ 3，对方提供 2"。不是能力冲突时返回空字符串。
 */
export function describeReleaseCapabilityConflict(payload?: APIErrorPayload) {
  const conflicts = (payload as ReleaseConflictPayload | undefined)?.conflicts;
  if (payload?.error !== "release capability conflict" || !conflicts?.length) {
    return "";
  }
  const lines = conflicts.map((conflict) => {
    const shortfalls = conflict.shortfalls
      .map(
        (item) =>
          `${item.name} 需要 ≥ ${item.required}，${item.provided === null || item.provided === undefined ? "未声明" : `对方提供 ${item.provided}`}`,
      )
      .join("；");
    if (conflict.reason === "common_missing") {
      return `${conflict.moduleName} 在该环境和运行时版本下没有生效中的发布（${shortfalls}）`;
    }
    const target = `${conflict.moduleName} #${conflict.buildNumber}（${conflict.releaseType === "gray" ? "比例灰度" : "全量"}）`;
    return `与 ${target} 不兼容：${shortfalls}`;
  });
  return `Common 与业务包能力不兼容，发布被拒绝。${lines.join("。")}`;
}

function getReleaseAPIErrorMessage(path: string, status: number, payload?: APIErrorPayload) {
  const capabilityConflict = describeReleaseCapabilityConflict(payload);
  if (capabilityConflict) {
    return capabilityConflict;
  }
  const error = payload?.error;
  if (error && releaseAPIErrorMessages[error]) {
    return releaseAPIErrorMessages[error];
  }
  return error ?? `Request ${path} failed with ${status}`;
}

function formatRecordNumber(value: string) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  const hour = `${date.getHours()}`.padStart(2, "0");
  const minute = `${date.getMinutes()}`.padStart(2, "0");
  const second = `${date.getSeconds()}`.padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}
