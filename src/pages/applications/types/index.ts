import type { APISchemas } from "@/api/client";
import type { PickedUser } from "@/components/common/UserPicker";
import type { PaginationMeta, PaginationParams } from "@/types/pagination";

export type ApplicationStatus = "运行中" | "维护中" | "已下线";
export type ApplicationStatusCode = APISchemas["Application"]["status"];

export type HostApplication = Omit<APISchemas["Application"], "status"> & {
  status: ApplicationStatus;
};

/** 应用成员就是该应用的应用级授权，见后端 docs/permissions.md。 */
export type ApplicationMemberRecord = APISchemas["RoleBinding"];

export type ApplicationDetail = APISchemas["ApplicationDetail"];

export type ApplicationSummary = APISchemas["ApplicationSummary"];

export type ApplicationsSnapshot = {
  applications: HostApplication[];
  details: Record<string, ApplicationDetail>;
  pagination: PaginationMeta;
  summary: ApplicationSummary;
};

export type ApplicationDeleteCheck = APISchemas["ApplicationDeleteCheck"];

export type ApplicationListFilters = {
  keyword: string;
  owner: string;
  platform: string;
  status: ApplicationStatusCode | "";
};

export type ApplicationListRequest = ApplicationListFilters & PaginationParams;

export type ApplicationOptions = APISchemas["ApplicationOptions"];

export type ApplicationMutationInput = APISchemas["ApplicationCreateRequest"];

export type ApplicationFormState = {
  description: string;
  environments: string[];
  name: string;
  owner: PickedUser;
  platforms: string[];
  slug: string;
  status: ApplicationStatusCode;
};

/** 编辑应用时表单的来源。 */
export type ApplicationWithDetail = { application: HostApplication; detail: ApplicationDetail };

export type ApplicationMemberFormState = {
  /** 0 表示永久。 */
  durationDays: number;
  roleKey: string;
  user: PickedUser;
};

export type ReleaseChannelFormState = {
  code: string;
  description: string;
  name: string;
};

/** 健康策略表单。两个比例在界面上按百分比填写，提交时换算成 0-1。 */
export type ReleaseHealthPolicyFormState = {
  autoStopGray: boolean;
  enabled: boolean;
  maxFailurePercent: number;
  minDeltaPercent: number;
  minUsers: number;
  windowMinutes: number;
};

/** 通知通道表单。编辑时 webhookUrl、secret 留空表示沿用已保存的值。 */
export type NotificationFormState = {
  enabled: boolean;
  events: APISchemas["NotificationChannel"]["events"];
  name: string;
  secret: string;
  webhookUrl: string;
};
