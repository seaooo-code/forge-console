import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { phoneNavItems } from "@/app/navigation";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { NavGroup } from "../types";
import { AccountPanel } from "./UserMenu";

const itemClass =
  "flex h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0 font-medium text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5";

/** 手机底部导航：四个常用入口，其余页面和账号收进「更多」。 */
export function PhoneNav({
  activeNavId,
  navGroups,
}: {
  activeNavId: string;
  navGroups: NavGroup[];
}) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const items = navGroups.flatMap((group) => group.items);
  const moreItems = items.filter((item) => !phoneNavItems.some((phone) => phone.id === item.id));
  const isMoreActive =
    activeNavId === "account" || moreItems.some((item) => item.id === activeNavId);
  const itemTone = (active: boolean) =>
    active
      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
      : "text-muted-foreground";

  return (
    <>
      <nav
        aria-label="主导航"
        className="fixed inset-x-3 bottom-[max(0.875rem,env(safe-area-inset-bottom))] z-30 flex rounded-full bg-popover p-1.5 shadow-raise lg:hidden"
      >
        {phoneNavItems.map(({ id, label }) => {
          const item = items.find((nav) => nav.id === id);
          if (!item) return null;
          const active = activeNavId === id;
          return (
            <Link
              key={id}
              aria-current={active ? "page" : undefined}
              className={cn(itemClass, "relative", itemTone(active))}
              to={item.href}
            >
              <item.icon aria-hidden="true" />
              {label}
              {item.badge?.count ? (
                <span className="absolute top-1.5 left-1/2 ml-2 size-2 rounded-full bg-destructive">
                  <span className="sr-only">{item.badge.label}</span>
                </span>
              ) : null}
            </Link>
          );
        })}
        <Button
          aria-expanded={isMoreOpen}
          className={cn(itemClass, itemTone(isMoreActive))}
          onClick={() => setIsMoreOpen(true)}
          type="button"
          variant="ghost"
        >
          <Ellipsis aria-hidden="true" />
          更多
        </Button>
      </nav>

      <Modal isOpen={isMoreOpen} labelledBy="phone-more-title" onClose={() => setIsMoreOpen(false)}>
        <h2 id="phone-more-title" className="sr-only">
          更多
        </h2>
        <div className="mb-3 flex flex-col">
          {moreItems.map((item) => (
            <Link
              key={item.id}
              className="flex h-13 items-center gap-3 rounded-2xl px-3 font-medium hover:bg-hover"
              onClick={() => setIsMoreOpen(false)}
              to={item.href}
            >
              <item.icon aria-hidden="true" className="size-5" />
              {item.label}
            </Link>
          ))}
        </div>
        <AccountPanel className="rounded-2xl bg-card p-2" onDone={() => setIsMoreOpen(false)} />
      </Modal>
    </>
  );
}
