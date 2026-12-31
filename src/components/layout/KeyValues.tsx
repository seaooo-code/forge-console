import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type KeyValuesProps = {
  className?: string;
  items: ({ label: string; value: ReactNode } | false | null | undefined)[];
};

/** 卡片里的键值对，一行一项：左边名称，右边内容。 */
export function KeyValues({ className, items }: KeyValuesProps) {
  return (
    <dl className={cn("m-0 grid gap-2.5 text-sm", className)}>
      {items.map((item) =>
        item ? (
          <div key={item.label} className="flex min-w-0 gap-3">
            <dt className="w-20 shrink-0 text-muted-foreground">{item.label}</dt>
            <dd className="m-0 min-w-0 flex-1 [overflow-wrap:anywhere]">{item.value || "没有"}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
