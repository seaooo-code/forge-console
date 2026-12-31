import { type APISchemas, createFetchClient } from "@/api/client";
import { toAuthSession } from "@/api/feishu-auth";
import type { AuthSession } from "@/types/auth";

const accountErrorMessages: Record<string, string> = {
  "invalid credentials": "现在的密码不对",
  "invalid local account input": "用户名或新密码不符合要求",
  "local identity required": "你不是用本地账号登录的，不能在这里改",
  "local username conflict": "这个用户名已经有人用了",
  unauthorized: "登录已经过期，请重新登录",
};

const fetchAccountJSON = createFetchClient(
  (path, status, payload) =>
    new Error(
      payload?.error
        ? (accountErrorMessages[payload.error] ?? payload.error)
        : `Request ${path} failed with ${status}`,
    ),
);

export async function updateLocalAccount(
  input: APISchemas["LocalAccountUpdateRequest"],
): Promise<AuthSession> {
  const payload = await fetchAccountJSON<APISchemas["AuthSessionResponse"]>(
    "/api/v1/auth/local/account",
    { body: JSON.stringify(input), method: "PATCH" },
  );
  return toAuthSession(payload);
}
