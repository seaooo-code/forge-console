import type { APISchemas } from "@/api/client";
import type { UpdateMode } from "@/constants";

export type BuildReleaseType = APISchemas["ReleaseCreateRequest"]["releaseType"];

export type ReleaseRolloutInput = APISchemas["ReleaseRolloutRequest"];

export type ReleaseRollout = APISchemas["ReleaseRollout"];

/** 比例灰度表单里的分阶段放量字段，规则见 forge-server/docs/release-rollouts.md。 */
export type ReleaseRolloutFormState = {
  rolloutEnabled: boolean;
  /** 逗号或空格分隔的比例，例如 "1, 10, 50"。 */
  rolloutSteps: string;
  rolloutIntervalMinutes: number;
};

export type BuildReleaseFormState = ReleaseRolloutFormState & {
  /** 发布渠道，空字符串表示默认渠道。 */
  channel: string;
  grayPercentage: number;
  releaseType: BuildReleaseType;
  /** 生效方式，空字符串表示跟随环境默认。 */
  updateMode: UpdateMode | "";
};

export type BuildReleaseInput = {
  buildRecordId: string;
  channel: string;
  grayPercentage: number;
  releaseType: BuildReleaseType;
  updateMode: UpdateMode | "";
  /** 比例灰度的放量计划，第一步就是 grayPercentage；为空表示手动调整比例。 */
  rollout?: ReleaseRolloutInput;
};
