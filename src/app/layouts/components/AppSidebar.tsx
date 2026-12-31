import { PanelLeft } from "lucide-react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

import { useConsoleLayoutStore } from "../model/use-console-layout-store";
import type { NavGroup, NavItem } from "../types";
import { UserMenu } from "./UserMenu";

type AppSidebarProps = {
  activeNavId: string;
  navGroups: NavGroup[];
};

export function AppSidebar({ activeNavId, navGroups }: AppSidebarProps) {
  const isNarrow = useMediaQuery("(max-width: 1199.98px)");
  const isSidebarCollapsed = useConsoleLayoutStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = useConsoleLayoutStore((state) => state.toggleSidebar);
  const collapsed = isNarrow || isSidebarCollapsed;

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col overflow-y-auto px-3 pt-5 pb-4 max-lg:hidden",
        collapsed ? "w-17" : "w-57",
      )}
    >
      <div className={cn("flex items-center gap-2.5 pb-6", collapsed ? "flex-col px-1" : "pl-2")}>
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary font-semibold text-base text-primary-foreground"
        >
          F
        </span>
        <span className={cn("flex-1 font-semibold text-base", collapsed && "sr-only")}>Forge</span>
        {isNarrow ? null : (
          <Button
            aria-label={collapsed ? "展开导航" : "收起导航"}
            className="text-muted-foreground hover:bg-background/60"
            onClick={toggleSidebar}
            size="icon"
            type="button"
            variant="ghost"
          >
            <PanelLeft />
          </Button>
        )}
      </div>

      <nav aria-label="主导航" className="flex flex-1 flex-col gap-5">
        {navGroups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <div
              className={cn("px-3.5 pb-1.5 text-muted-foreground text-xs", collapsed && "sr-only")}
            >
              {group.label}
            </div>
            {group.items.map((item) => (
              <NavLink
                key={item.id}
                active={activeNavId === item.id}
                collapsed={collapsed}
                item={item}
              />
            ))}
          </div>
        ))}
      </nav>

      <UserMenu active={activeNavId === "account"} collapsed={collapsed} />
    </aside>
  );
}

function NavLink({
  active,
  collapsed,
  item: { badge, href, icon: Icon, label },
}: {
  active: boolean;
  collapsed: boolean;
  item: NavItem;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "relative flex h-10.5 shrink-0 items-center gap-3 rounded-full px-3.5 font-medium text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        collapsed && "h-11 justify-center px-0",
        active ? "bg-background dark:bg-secondary" : "hover:bg-background/50",
      )}
      title={collapsed ? label : undefined}
      to={href}
    >
      <Icon aria-hidden="true" className="size-4.5 shrink-0" />
      {collapsed ? null : <span className="flex-1 truncate">{label}</span>}
      {badge?.count ? (
        <span
          className={cn(
            "flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-medium text-primary-foreground text-xs",
            collapsed && "absolute top-1 right-1 size-2 min-w-0 p-0 text-[0px]",
          )}
        >
          <span aria-hidden="true">{badge.count}</span>
          <span className="sr-only">{badge.label}</span>
        </span>
      ) : null}
    </Link>
  );
}
