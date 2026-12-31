import { ArrowLeft } from "lucide-react";
import { Suspense, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";

import { findNavLocation, navGroups } from "@/app/navigation";
import { ApplicationSwitcher } from "@/components/common/ApplicationSwitcher";
import { Canvas, PageCrumb } from "@/components/layout";
import { Button } from "@/components/ui/button";

import { AppSidebar } from "./components/AppSidebar";
import { PhoneNav } from "./components/PhoneNav";
import { useFailedBuildCount, usePendingRequestCount } from "./hooks";

/** 这些页面自己排布多块画布（列表 + 详情面板），外框不再包一层画布。 */
const isFullBleedPath = (path: string) =>
  path === "/" || /^\/(builds|release-records|audit-logs)(\/|$)/.test(path);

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
        {/* 线上现状在手机上有自己的页头，其余页面共用这一条。 */}
        {pathname === "/" ? null : (
          <div className="flex h-14 shrink-0 items-center gap-2 pr-2 pl-5 font-semibold lg:hidden">
            {location?.parent ? (
              <Link
                aria-label={`返回${location.parent.label}`}
                className="-ml-3 flex size-11 items-center justify-center rounded-full"
                to={location.parent.href}
              >
                <ArrowLeft className="size-5" />
              </Link>
            ) : null}
            <span className="flex-1 truncate">{location?.parent?.label ?? "Forge"}</span>
            {location?.scoped ? <ApplicationSwitcher /> : null}
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 gap-3">
          {isFullBleedPath(pathname) ? (
            <Suspense fallback={<Canvas className="animate-pulse">{null}</Canvas>}>
              <Outlet />
            </Suspense>
          ) : (
            <Canvas>
              {location ? <PageCrumb {...location} /> : null}
              <Suspense fallback={<PageFallback />}>
                <Outlet />
              </Suspense>
            </Canvas>
          )}
        </div>
      </main>

      <PhoneNav activeNavId={activeNavId} navGroups={groups} />
    </div>
  );
}

function PageFallback() {
  return (
    <div className="flex flex-col gap-6">
      <div className="h-16 animate-pulse rounded-2xl bg-card" />
      <div className="h-96 animate-pulse rounded-2xl bg-card" />
    </div>
  );
}

export function ConsoleRouteNotFound() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-start gap-2 py-10">
      <h1 className="font-semibold text-2xl text-foreground tracking-tight">页面不存在</h1>
      <p className="text-muted-foreground text-sm">当前路径没有对应页面，请从导航重新选择。</p>
      <Button variant="outline" type="button" className="mt-3" onClick={() => navigate("/")}>
        返回线上现状
      </Button>
    </div>
  );
}
