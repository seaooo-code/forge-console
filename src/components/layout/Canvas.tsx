import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** 放页面内容的白色大圆角面板。 */
export function Canvas({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-y-auto rounded-panel bg-background px-4 pt-5 pb-28 max-lg:rounded-b-none lg:px-7 lg:pt-5 lg:pb-8",
        className,
      )}
    >
      {children}
    </section>
  );
}
