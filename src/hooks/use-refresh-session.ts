import { useCallback } from "react";

import { fetchAuthSession } from "@/api/feishu-auth";
import { useAuthStore } from "@/store/use-auth-store";

/** 重新读取会话，授权、收回或审批通过后让当前用户的权限立即生效。读取失败时保留原会话。 */
export function useRefreshSession() {
  const setSession = useAuthStore((state) => state.setSession);
  return useCallback(async () => {
    try {
      const session = await fetchAuthSession();
      if (session) {
        setSession(session);
      }
    } catch {
      // 会话刷新失败不影响当前操作结果，下次进入页面时会重新读取。
    }
  }, [setSession]);
}
