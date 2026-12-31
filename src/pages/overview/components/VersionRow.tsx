import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** 弹窗里的一行版本：提交说明、构建号和时间，右侧是操作或比例。 */
export function VersionRow({
  children,
  dotClass,
  meta,
  name,
}: {
  children?: ReactNode;
  /** 在当前版本里用来和比例条对应的颜色点。 */
  dotClass?: string;
  meta: ReactNode;
  name: string;
}) {
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium text-sm" title={name}>
          {name}
        </div>
        <div className="flex min-w-0 items-center text-muted-foreground text-xs">
          {dotClass ? (
            <i
              aria-hidden="true"
              className={cn("mr-1.5 size-2.5 shrink-0 rounded-full", dotClass)}
            />
          ) : null}
          <span className="truncate">{meta}</span>
        </div>
      </div>
      {children}
    </div>
  );
}
