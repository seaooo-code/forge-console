import type { StorageConfigRecord } from "@/types/storage";

import type { StorageFormState, StorageMutationInput } from "../types";

export function buildStorageInput(
  form: StorageFormState,
  status: StorageConfigRecord["status"],
): StorageMutationInput {
  return {
    accessKeyId: form.accessKeyId.trim(),
    adapter: "S3",
    bucket: form.bucket.trim(),
    endpoint: form.endpoint.trim(),
    forcePathStyle: form.forcePathStyle,
    name: form.name.trim(),
    ownerUserId: form.owner.id,
    publicBaseUrl: form.publicBaseUrl.trim(),
    region: form.region.trim(),
    secretAccessKey: form.secretAccessKey.trim(),
    status,
  };
}

/** 影响能不能连上的内容。它变了就要重新测试，只改名称、负责人和下载地址不用。 */
export function connectionSignature(form: StorageFormState) {
  return JSON.stringify([
    form.accessKeyId.trim(),
    form.bucket.trim(),
    form.endpoint.trim(),
    form.forcePathStyle,
    form.region.trim(),
    form.secretAccessKey.trim(),
  ]);
}

export function validateHTTPURL(value: string) {
  const url = URL.parse(value.trim());
  return (
    (url && (url.protocol === "https:" || url.protocol === "http:")) ||
    "要填完整的地址，以 https:// 或 http:// 开头"
  );
}
