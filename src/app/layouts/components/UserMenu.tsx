import { KeyRound, LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { logoutAuthSession } from "@/api/feishu-auth";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/use-auth-store";

import { TenantSwitcher } from "./TenantSwitcher";
import { ThemeSwitch } from "./ThemeSwitch";

export function UserMenu({ active, collapsed }: { active: boolean; collapsed: boolean }) {
  const [open, setOpen] = useState(false);
  const user = useAuthStore((state) => state.session?.user);

  if (!user) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          type="button"
          aria-label={collapsed ? `账号：${user.name ?? ""}` : undefined}
          className={cn(
            "mt-4 h-11 shrink-0 justify-start gap-2.5 px-2 hover:bg-background/50",
            collapsed && "justify-center px-0",
            active && "bg-background hover:bg-background dark:bg-secondary",
          )}
        >
          <UserAvatar avatarURL={user.avatarUrl} name={user.name ?? ""} />
          {collapsed ? null : <span className="truncate">{user.name}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-64 p-2" sideOffset={8}>
        <AccountPanel onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** 账号信息、租户、外观、账号设置和退出。电脑上在侧边栏底部弹出，手机上放在「更多」里。 */
export function AccountPanel({ className, onDone }: { className?: string; onDone: () => void }) {
  const navigate = useNavigate();
  const session = useAuthStore((state) => state.session);
  const clearSession = useAuthStore((state) => state.clearSession);
  const user = session?.user;

  if (!session || !user) {
    return null;
  }

  const displayName = user.name ?? "";
  const role = session.platformAdmin
    ? "超级管理员"
    : session.roles.map((item) => item.name).join("、") || "成员";

  const handleLogout = async () => {
    onDone();
    try {
      await logoutAuthSession();
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center gap-2.5 px-2 py-1.5">
        <UserAvatar avatarURL={user.avatarUrl} name={displayName} />
        <div className="min-w-0 leading-snug">
          <div className="truncate font-medium text-sm">{displayName}</div>
          <div className="truncate text-muted-foreground text-xs">
            {[role, session.activeTenant.name].filter(Boolean).join("，")}
          </div>
          {user.email ? (
            <div className="truncate text-muted-foreground text-xs">{user.email}</div>
          ) : null}
        </div>
      </div>
      <TenantSwitcher />
      <div className="flex items-center justify-between py-1 pr-1 pl-3 text-sm">
        外观
        <ThemeSwitch />
      </div>
      {session.identity.provider === "local" ? (
        <Button
          className="h-10 w-full justify-start gap-2.5 px-3"
          onClick={() => {
            onDone();
            navigate("/account");
          }}
          type="button"
          variant="ghost"
        >
          <KeyRound />
          账号设置
        </Button>
      ) : null}
      <Button
        variant="ghost"
        type="button"
        onClick={handleLogout}
        className="h-10 w-full justify-start gap-2.5 px-3 text-destructive hover:bg-destructive-soft hover:text-destructive"
      >
        <LogOut />
        退出登录
      </Button>
    </div>
  );
}

function UserAvatar({ avatarURL, name }: { avatarURL?: string; name: string }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-foreground font-medium text-background text-xs">
      {avatarURL ? (
        <img alt={name} className="size-full object-cover" src={avatarURL} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

function getInitials(value: string) {
  const normalizedValue = value.trim();
  if (!normalizedValue) {
    return "FS";
  }

  if (/^[a-zA-Z]/.test(normalizedValue)) {
    return normalizedValue
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((item) => item[0]?.toUpperCase())
      .join("");
  }

  return normalizedValue.slice(0, 1);
}
