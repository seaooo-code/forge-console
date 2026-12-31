import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock,
  LoaderCircle,
  type LucideIcon,
  Percent,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatusChipKind = "canceled" | "failed" | "gray" | "none" | "ok" | "running" | "waiting";

const kinds: Record<StatusChipKind, { icon: LucideIcon; iconClass: string }> = {
  canceled: { icon: Ban, iconClass: "text-muted-foreground" },
  failed: { icon: CircleAlert, iconClass: "text-destructive" },
  gray: { icon: Percent, iconClass: "text-route-percentage" },
  none: { icon: CircleDashed, iconClass: "text-muted-foreground" },
  ok: { icon: CircleCheck, iconClass: "text-success" },
  running: { icon: LoaderCircle, iconClass: "animate-spin text-info motion-reduce:animate-none" },
  waiting: { icon: Clock, iconClass: "text-warning" },
};

/** 状态标签：图标加文字，不单靠颜色区分。 */
export function StatusChip({
  children,
  className,
  kind,
}: {
  children: ReactNode;
  className?: string;
  kind: StatusChipKind;
}) {
  const { icon: Icon, iconClass } = kinds[kind];
  return (
    <span
      className={cn(
        "inline-flex h-6.5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary pr-2.5 pl-2 font-medium text-foreground text-xs",
        kind === "failed" && "bg-destructive-soft",
        className,
      )}
    >
      <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", iconClass)} strokeWidth={2.25} />
      {children}
    </span>
  );
}
