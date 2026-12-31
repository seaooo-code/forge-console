import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";
import type { EnvironmentMutationInput, EnvironmentsSnapshot, RuntimeEnvironment } from "../types";

export const environmentsSnapshotQueryKey = ["environments"] as const;

export const environmentStorageOptionsQueryKey = ["environments", "storage-options"] as const;

type EnvironmentsAPIResponse = APISchemas["EnvironmentsResponse"];

type EnvironmentDetailAPIResponse = APISchemas["EnvironmentDetailResponse"];

export class EnvironmentAPIError extends Error {
  readonly payload?: APIErrorPayload;
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload) {
    super(getEnvironmentAPIErrorMessage(path, status, payload));
    this.name = "EnvironmentAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new EnvironmentAPIError(path, status, payload),
);

export async function fetchEnvironmentsSnapshot(): Promise<EnvironmentsSnapshot> {
  const payload = await fetchJSON<EnvironmentsAPIResponse>("/api/v1/environments");
  return { environments: payload.environments.map(normalizeEnvironment) };
}

/** 按 environmentIds 的先后保存环境顺序，必须包含全部环境，返回调整后的列表。 */
export async function reorderEnvironments(environmentIds: string[]): Promise<EnvironmentsSnapshot> {
  const input: APISchemas["EnvironmentOrderRequest"] = { codes: environmentIds };
  const payload = await fetchJSON<EnvironmentsAPIResponse>("/api/v1/environments/order", {
    body: JSON.stringify(input),
    method: "PUT",
  });
  return { environments: payload.environments.map(normalizeEnvironment) };
}

export async function createEnvironment(
  input: EnvironmentMutationInput,
): Promise<RuntimeEnvironment> {
  const payload = await fetchJSON<EnvironmentDetailAPIResponse>("/api/v1/environments", {
    body: JSON.stringify(input),
    method: "POST",
  });

  return normalizeEnvironment(payload.environment);
}

export async function updateEnvironment(
  environmentId: string,
  input: EnvironmentMutationInput,
): Promise<RuntimeEnvironment> {
  const payload = await fetchJSON<EnvironmentDetailAPIResponse>(
    `/api/v1/environments/${encodeURIComponent(environmentId)}`,
    {
      body: JSON.stringify(input),
      method: "PATCH",
    },
  );

  return normalizeEnvironment(payload.environment);
}

function normalizeEnvironment(environment: RuntimeEnvironment): RuntimeEnvironment {
  return {
    ...environment,
    id: String(environment.id),
    updatedAt: formatUpdatedAt(environment.updatedAt),
  };
}

function formatUpdatedAt(value: string) {
  if (!value) {
    return "";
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

const environmentAPIErrorMessages: Record<string, string> = {
  "environment order outdated": "环境刚有增减，列表已更新，请确认顺序后再保存",
  forbidden: "你没有管理环境的权限",
  "internal server error": "服务端内部错误，请稍后重试",
  "invalid environment request": "填写的内容不对，请检查后再试",
  "storage configuration not found": "选的存储已经不存在了，换一个",
};

function getEnvironmentAPIErrorMessage(path: string, status: number, payload?: APIErrorPayload) {
  const error = payload?.error;
  if (error) {
    return environmentAPIErrorMessages[error] ?? error;
  }
  return `Request ${path} failed with ${status}`;
}
