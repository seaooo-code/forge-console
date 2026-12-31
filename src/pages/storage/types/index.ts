import type { APISchemas } from "@/api/client";
import type { PickedUser } from "@/components/common/UserPicker";

export type StorageMutationInput = APISchemas["StorageConfigurationCreateRequest"];

export type StorageTestResult = APISchemas["StorageConfigurationTestResponse"];

export type StorageFormState = {
  accessKeyId: string;
  bucket: string;
  endpoint: string;
  forcePathStyle: boolean;
  name: string;
  owner: PickedUser;
  publicBaseUrl: string;
  region: string;
  secretAccessKey: string;
};
