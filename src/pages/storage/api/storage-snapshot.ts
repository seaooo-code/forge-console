import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";
import type { StorageConfigRecord } from "@/types/storage";
import type { StorageMutationInput, StorageTestResult } from "../types";

export const storageSnapshotQueryKey = ["storage-snapshot"] as const;

type StorageConfigurationAPIResponse = APISchemas["StorageConfigurationDetailResponse"];

export class StorageAPIError extends Error {
  readonly payload?: APIErrorPayload;
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload) {
    super(getStorageAPIErrorMessage(path, status, payload));
    this.name = "StorageAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new StorageAPIError(path, status, payload),
);

export async function createStorageConfiguration(
  input: StorageMutationInput,
): Promise<StorageConfigRecord> {
  const payload = await fetchJSON<StorageConfigurationAPIResponse>(
    "/api/v1/storage/configurations",
    {
      body: JSON.stringify(input),
      method: "POST",
    },
  );

  return payload.configuration;
}

export async function testStorageConfiguration(
  input: StorageMutationInput,
  storageId?: string,
): Promise<StorageTestResult> {
  return fetchJSON<StorageTestResult>("/api/v1/storage/configurations/test", {
    body: JSON.stringify(storageId ? { ...input, id: storageId } : input),
    method: "POST",
  });
}

export async function updateStorageConfiguration(
  storageId: string,
  input: StorageMutationInput,
): Promise<StorageConfigRecord> {
  const payload = await fetchJSON<StorageConfigurationAPIResponse>(
    `/api/v1/storage/configurations/${encodeURIComponent(storageId)}`,
    {
      body: JSON.stringify(input),
      method: "PATCH",
    },
  );

  return payload.configuration;
}

export async function deleteStorageConfiguration(storageId: string): Promise<StorageConfigRecord> {
  const payload = await fetchJSON<StorageConfigurationAPIResponse>(
    `/api/v1/storage/configurations/${encodeURIComponent(storageId)}`,
    {
      method: "DELETE",
    },
  );

  return payload.configuration;
}

const storageAPIErrorMessages: Record<string, string> = {
  forbidden: "你没有管理存储的权限",
  "internal server error": "服务端内部错误，请稍后重试",
  "invalid storage configuration request": "填写的内容不对，请检查后再试",
  "storage configuration already exists": "已经有同名的存储，换一个名称",
  "storage configuration is referenced by environments": "还有环境在用它，现在不能删除",
  "storage configuration not found": "这份存储已经不存在了",
  "storage configuration test failed": "没有连上，请检查填写的内容",
  "storage service unavailable": "存储服务暂不可用",
};

function getStorageAPIErrorMessage(path: string, status: number, payload?: APIErrorPayload) {
  const error = payload?.error;
  if (error) {
    return storageAPIErrorMessages[error] ?? error;
  }
  return `Request ${path} failed with ${status}`;
}
