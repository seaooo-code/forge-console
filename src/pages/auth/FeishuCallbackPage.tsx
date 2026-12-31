import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import {
  clearPendingFeishuLogin,
  completeFeishuAuthorization,
  takeStoredAuthRedirectPath,
} from "@/api/feishu-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/use-auth-store";

import { AuthCard } from "./components/AuthCard";

export function FeishuCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState("");

  useEffect(() => {
    // 能回到回调页，说明飞书接受了当前域名的回调地址。
    clearPendingFeishuLogin();
    const denied = searchParams.get("error");
    const code = searchParams.get("code");
    const state = searchParams.get("state");

    if (denied) {
      setError("你在飞书里取消了授权，可以重新登录。");
      return;
    }
    if (!code || !state) {
      setError("飞书返回的内容不完整，请重新登录。");
      return;
    }

    let mounted = true;

    completeFeishuAuthorization(code, state)
      .then((session) => {
        if (!mounted) {
          return;
        }

        const redirectPath = takeStoredAuthRedirectPath();
        setSession(session);
        navigate(redirectPath, { replace: true });
      })
      .catch((caughtError: unknown) => {
        if (!mounted) {
          return;
        }

        setError(caughtError instanceof Error ? caughtError.message : "没有登录成功，请重试");
      });

    return () => {
      mounted = false;
    };
  }, [navigate, searchParams, setSession]);

  return error ? (
    <AuthCard title="登录没有完成">
      <Alert variant="danger">{error}</Alert>
      <Button
        className="mt-4 w-full"
        onClick={() => navigate("/login", { replace: true })}
        size="lg"
        type="button"
      >
        返回登录页
      </Button>
    </AuthCard>
  ) : (
    <AuthCard title="正在登录">
      <p className="m-0 flex items-center gap-2 text-muted-foreground text-sm" role="status">
        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
        正在向飞书确认你的身份
      </p>
    </AuthCard>
  );
}
