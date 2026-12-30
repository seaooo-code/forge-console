import { type APISchemas, createFetchClient } from "@/api/client";
import { toAuthSession } from "@/api/feishu-auth";
import type { AuthSession } from "@/types/auth";

const accountErrorMessages: Record<string, string> = {
  "invalid credentials": "当前密码不正确",
  "invalid local account input": "用户名或新密码不符合要求",
  "local identity required": "当前会话不是本地账号，不能在这里修改",
  "local username conflict": "该用户名已被当前租户中的其他账号使用",
  unauthorized: "登录状态已失效，请重新登录",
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
