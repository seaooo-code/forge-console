import type { ReactNode } from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

/** 行首的方块：构建号或图标。灰度中是黄色，失败是粉红色。 */
export function RecordTile({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "failed" | "gray";
}) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary font-semibold text-foreground text-sm tabular-nums max-lg:size-12 [&_svg]:size-5",
        tone === "gray" && "bg-route-percentage-soft",
        tone === "failed" && "bg-destructive-soft",
        className,
      )}
    >
      {children}
    </span>
  );
}

type RecordRowProps = {
  leading?: ReactNode;
  sub?: ReactNode;
  title: ReactNode;
  to: string;
  /** 右侧的状态或按钮，不跟随整行跳转。 */
  trailing?: ReactNode;
};

/** 手机上代替表格的一行：点整行进详情，右侧放状态或操作。外层用 ul。 */
export function RecordRow({ leading, sub, title, to, trailing }: RecordRowProps) {
  return (
    <li className="flex items-center gap-2 rounded-xl py-2 pr-2 pl-2 active:bg-hover">
      <Link
        className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        to={to}
      >
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-base">{title}</span>
          {sub ? <span className="block truncate text-muted-foreground text-sm">{sub}</span> : null}
        </span>
      </Link>
      {trailing}
    </li>
  );
}
