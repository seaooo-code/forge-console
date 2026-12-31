import type { APISchemas } from "@/api/client";

export type RuntimeEnvironment = APISchemas["Environment"];

export type EnvironmentStatusCode = APISchemas["EnvironmentCreateRequest"]["status"];

export type EnvironmentCardTone = RuntimeEnvironment["tone"];

export type EnvironmentIcon = RuntimeEnvironment["icon"];

export type EnvironmentsSnapshot = {
  environments: RuntimeEnvironment[];
};

export type EnvironmentMutationInput = APISchemas["EnvironmentCreateRequest"];

export type EnvironmentFormState = {
  allowTestPlans: boolean;
  /** 受保护环境：发布、回滚还需要 release:protected。 */
  protected: boolean;
  code: string;
  defaultUpdateMode: RuntimeEnvironment["defaultUpdateMode"];
  description: string;
  icon: EnvironmentIcon;
  name: string;
  status: EnvironmentStatusCode;
  storageConfigurationId: string;
  tone: EnvironmentCardTone;
};
