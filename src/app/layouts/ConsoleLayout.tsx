import { Suspense, useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";

import { findNavLocation, navGroups } from "@/app/navigation";
import { Toaster } from "@/components/common/Toaster";
import { Canvas, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";

import { AppSidebar } from "./components/AppSidebar";
import { PhoneNav } from "./components/PhoneNav";
import { useFailedBuildCount, usePendingRequestCount } from "./hooks";

export function ConsoleLayout() {
  const { pathname } = useLocation();
  const location = findNavLocation(pathname);
  const activeNavId = location?.navId ?? "";
  const failedBuildCount = useFailedBuildCount();
  const pendingRequestCount = usePendingRequestCount();
  const badges: Record<string, { count: number; label: string }> = {
    builds: { count: failedBuildCount, label: `${failedBuildCount} 个构建失败` },
    settings: { count: pendingRequestCount, label: `${pendingRequestCount} 个权限申请待审批` },
  };
  const groups = navGroups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, badge: badges[item.id] })),
  }));
  const title = location?.title ?? "页面不存在";

  useEffect(() => {
    document.title = `${title} · Forge`;
  }, [title]);

  return (
    <div className="flex min-h-dvh text-foreground lg:h-dvh">
      <AppSidebar activeNavId={activeNavId} navGroups={groups} />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col lg:p-3 lg:pl-0">
        <div className="flex min-h-0 min-w-0 flex-1">
          <Suspense fallback={<Canvas className="animate-pulse max-lg:mt-14">{null}</Canvas>}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <PhoneNav activeNavId={activeNavId} navGroups={groups} />
      <Toaster />
    </div>
  );
}

export function ConsoleRouteNotFound() {
  return (
    <PageFrame title="页面不存在" summary="这个地址没有对应的页面，可能是链接写错了。">
      <Button asChild variant="outline">
        <Link to="/">回到线上现状</Link>
      </Button>
    </PageFrame>
  );
}
