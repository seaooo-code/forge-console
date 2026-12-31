import { LogOut } from "lucide-react";
import { useState } from "react";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { PageFrame, SectionCard } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-logout";
import { MyTestAccounts } from "@/pages/test-plans";
import { useAuthStore } from "@/store/use-auth-store";

import { LocalAccountCard } from "./components/LocalAccountCard";

/** 自己的账号：用户名和密码、测试账号、退出登录。 */
export function AccountPage() {
  const session = useAuthStore((state) => state.session);
  const logout = useLogout();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  return (
    <>
      <PageFrame
        actions={
          <Button onClick={() => setIsLoggingOut(true)} size="lg" type="button" variant="outline">
            <LogOut />
            退出登录
          </Button>
        }
        summary={[session?.user.name, session?.activeTenant.name].filter(Boolean).join("，")}
        title="账号"
      >
        <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
          {session?.identity.provider === "local" ? (
            <LocalAccountCard username={session.identity.username ?? ""} />
          ) : (
            <SectionCard description="你用飞书登录，姓名和密码在飞书里改。" title="用户名和密码" />
          )}
          <MyTestAccounts />
        </div>
      </PageFrame>
      {isLoggingOut ? (
        <DeleteDialog
          confirmLabel="退出登录"
          description="没有保存的内容会丢失。"
          onClose={() => setIsLoggingOut(false)}
          onConfirm={logout}
          title="退出登录？"
          tone="default"
        />
      ) : null}
    </>
  );
}
