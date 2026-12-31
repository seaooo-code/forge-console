import type { APISchemas } from "@/api/client";

export type ArtifactAccessTokenStatus = APISchemas["ArtifactAccessToken"]["status"];

export type ArtifactAccessTokenRecord = APISchemas["ArtifactAccessToken"];

export type AccessTokensSnapshot = {
  tokens: ArtifactAccessTokenRecord[];
};

export type ArtifactAccessTokenCreateInput = APISchemas["ArtifactAccessTokenCreateRequest"];

export type ArtifactAccessTokenGenerateResult = APISchemas["ArtifactAccessTokenGenerateResponse"];

export type AccessTokenFormState = {
  /** 多少天后到期，0 表示不会到期。 */
  durationDays: number;
  name: string;
};
