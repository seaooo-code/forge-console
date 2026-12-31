import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SectionCardProps = {
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  description?: ReactNode;
  title?: ReactNode;
};

/** 详情和设置页里的一块内容：浅灰卡片，标题在左，操作在右。 */
export function SectionCard({
  actions,
  children,
  className,
  description,
  title,
}: SectionCardProps) {
  return (
    <section className={cn("min-w-0 rounded-[22px] bg-card p-4 lg:p-5", className)}>
      {title || actions ? (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 basis-32">
            <h2 className="m-0 font-semibold text-base">{title}</h2>
            {description ? (
              <p className="m-0 mt-0.5 text-muted-foreground text-sm">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
