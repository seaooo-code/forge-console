import { useNavigate } from "react-router";

import { logoutAuthSession } from "@/api/feishu-auth";
import { useAuthStore } from "@/store/use-auth-store";

/** 退出登录并回到登录页。接口失败时也清掉本地的登录状态。 */
export function useLogout() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((state) => state.clearSession);

  return async () => {
    try {
      await logoutAuthSession();
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };
}
