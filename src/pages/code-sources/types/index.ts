import type { APISchemas } from "@/api/client";

export type CodeSourceApp = APISchemas["CodeSourceApp"];

export type CodeSourceInstallURL = APISchemas["CodeSourceInstallURL"];

export type CodeSourceAppManifest = APISchemas["CodeSourceAppManifest"];

export type CodeSourceConnection = APISchemas["CodeSourceConnection"];

export type CodeSourceConnectionCreateRequest = APISchemas["CodeSourceConnectionCreateRequest"];

export type CodeSourceConnectionUpdateRequest = APISchemas["CodeSourceConnectionUpdateRequest"];

export type CodeSourcesSnapshot = {
  apps: CodeSourceApp[];
};

/** 凭证过期提示级别：expired 已过期，expiring 在提示窗口内即将过期。 */
export type CredentialExpiryLevel = "expired" | "expiring" | "none";

export type GitLabConnectionFormValues = {
  credential: string;
  name: string;
  webBaseUrl: string;
};
