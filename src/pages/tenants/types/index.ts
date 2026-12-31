import type { APISchemas } from "@/api/client";

export type Tenant = APISchemas["Tenant"];

export type TenantCreateInput = APISchemas["TenantCreateRequest"];

export type TenantUpdateInput = APISchemas["TenantUpdateRequest"];

export type TenantFormState = {
  feishuAppId: string;
  feishuAppSecret: string;
  id: string;
  isActive: boolean;
  name: string;
  sortOrder: string;
};
