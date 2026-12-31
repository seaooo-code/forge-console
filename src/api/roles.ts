import { type APIErrorPayload, type APISchemas, createFetchClient } from "@/api/client";

/** 角色、授权和角色申请接口，应用成员、角色与权限、权限申请三个页面共用。规则见后端 docs/permissions.md。 */

export type PermissionInfo = APISchemas["PermissionInfo"];
export type RoleRecord = APISchemas["Role"];
export type RoleScope = RoleRecord["scope"];
export type RoleBindingRecord = APISchemas["RoleBinding"];
export type RoleRequestRecord = APISchemas["RoleRequest"];
export type RoleRequestStatus = RoleRequestRecord["status"];
export type RoleInput = APISchemas["RoleRequestBody"];
export type RoleBindingInput = APISchemas["RoleBindingRequest"];
export type RoleRequestInput = APISchemas["RoleRequestCreateRequest"];

export const permissionsQueryKey = ["permissions"] as const;
export const rolesQueryKey = ["roles"] as const;
export const roleBindingsRootQueryKey = ["role-bindings"] as const;
/** applicationId 为空时是对所有应用生效的授权。 */
export const roleBindingsQueryKey = (applicationId = "") =>
  [...roleBindingsRootQueryKey, applicationId] as const;
export const roleRequestsQueryKey = (view: "mine" | "review", status = "") =>
  ["role-requests", view, status] as const;
export const roleRequestsRootQueryKey = ["role-requests"] as const;

/** 授权和申请可选的期限，0 表示永久。 */
export const roleDurationOptions = [
  { label: "7 天", value: 7 },
  { label: "30 天", value: 30 },
  { label: "90 天", value: 90 },
  { label: "长期有效", value: 0 },
] as const;

export const roleScopeLabels: Record<RoleScope, string> = {
  application: "单个应用",
  tenant: "所有应用",
};

const roleAPIErrorMessages: Record<string, string> = {
  "application must keep a permanent owner": "每个应用至少要有一个长期的负责人",
  "builtin role is read only": "内置角色不能修改",
  "cannot grant role to yourself": "不能给自己授权，也不能审批自己的申请",
  forbidden: "你没有权限这样做",
  "invalid role binding request": "填写的内容不对，请检查后再试",
  "invalid role request": "填写的内容不对，请检查后再试",
  "role binding not found": "这个授权已经被收回了",
  "role in use": "还有人拥有这个角色，或者有人正在申请它，先处理完再删除",
  "role name already exists": "已经有同名的角色",
  "role not found": "角色不存在",
  "role request conflict": "这个角色已经申请过、还在等审批，或者你已经拥有它了",
  "role request is not pending": "这个申请已经处理过了",
  "role request not found": "申请不存在",
};

export class RoleAPIError extends Error {
  readonly payload?: APIErrorPayload;
  readonly status: number;

  constructor(path: string, status: number, payload?: APIErrorPayload) {
    const error = payload?.error;
    super(error ? (roleAPIErrorMessages[error] ?? error) : `Request ${path} failed with ${status}`);
    this.name = "RoleAPIError";
    this.payload = payload;
    this.status = status;
  }
}

const fetchJSON = createFetchClient(
  (path, status, payload) => new RoleAPIError(path, status, payload),
  { allowEmpty: true },
);

export async function fetchPermissions(): Promise<PermissionInfo[]> {
  const payload = await fetchJSON<APISchemas["PermissionsResponse"]>("/api/v1/permissions");
  return payload.permissions;
}

export async function fetchRoles(): Promise<RoleRecord[]> {
  const payload = await fetchJSON<APISchemas["RolesResponse"]>("/api/v1/roles");
  return payload.roles;
}

export async function createRole(input: RoleInput): Promise<RoleRecord> {
  return fetchJSON<RoleRecord>("/api/v1/roles", { body: JSON.stringify(input), method: "POST" });
}

export async function updateRole(key: string, input: RoleInput): Promise<RoleRecord> {
  return fetchJSON<RoleRecord>(`/api/v1/roles/${encodeURIComponent(key)}`, {
    body: JSON.stringify(input),
    method: "PATCH",
  });
}

export async function deleteRole(key: string): Promise<void> {
  await fetchJSON<void>(`/api/v1/roles/${encodeURIComponent(key)}`, { method: "DELETE" });
}

export async function fetchRoleBindings(applicationId = ""): Promise<RoleBindingRecord[]> {
  const query = applicationId ? `?applicationId=${encodeURIComponent(applicationId)}` : "";
  const payload = await fetchJSON<APISchemas["RoleBindingsResponse"]>(
    `/api/v1/role-bindings${query}`,
  );
  return payload.bindings;
}

export async function grantRole(input: RoleBindingInput): Promise<RoleBindingRecord> {
  return fetchJSON<RoleBindingRecord>("/api/v1/role-bindings", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export async function revokeRoleBinding(id: string): Promise<void> {
  await fetchJSON<void>(`/api/v1/role-bindings/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function fetchRoleRequests(
  view: "mine" | "review",
  status = "",
): Promise<RoleRequestRecord[]> {
  const searchParams = new URLSearchParams({ view });
  if (status) {
    searchParams.set("status", status);
  }
  const payload = await fetchJSON<APISchemas["RoleRequestsResponse"]>(
    `/api/v1/role-requests?${searchParams.toString()}`,
  );
  return payload.requests;
}

export async function createRoleRequest(input: RoleRequestInput): Promise<RoleRequestRecord> {
  return fetchJSON<RoleRequestRecord>("/api/v1/role-requests", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export async function reviewRoleRequest(
  id: string,
  decision: "approve" | "reject",
  comment: string,
): Promise<RoleRequestRecord> {
  return fetchJSON<RoleRequestRecord>(
    `/api/v1/role-requests/${encodeURIComponent(id)}/${decision}`,
    {
      body: JSON.stringify({ comment } satisfies APISchemas["RoleReviewRequest"]),
      method: "POST",
    },
  );
}

export async function cancelRoleRequest(id: string): Promise<RoleRequestRecord> {
  return fetchJSON<RoleRequestRecord>(`/api/v1/role-requests/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
}
