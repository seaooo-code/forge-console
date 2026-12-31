import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type EntityCardProps = {
  actions?: ReactNode;
  /** 图标，或者自带底色的图标块。 */
  icon: LucideIcon | ReactNode;
  /** 下方的几项信息。 */
  meta?: ({ label: string; value: ReactNode } | false | null)[];
  /** 名称右边的状态。 */
  status?: ReactNode;
  sub?: ReactNode;
  title: ReactNode;
};

/** 设置类列表里的一条：浅灰卡片，左侧图标，右侧操作，下面几项信息。 */
export function EntityCard({ actions, icon, meta = [], status, sub, title }: EntityCardProps) {
  const items = meta.filter((item) => Boolean(item)) as { label: string; value: ReactNode }[];
  const isIconComponent =
    typeof icon === "function" || (icon && typeof icon === "object" && "render" in icon);
  const Icon = icon as LucideIcon;

  return (
    <li className="rounded-[22px] bg-card p-4 lg:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
          {isIconComponent ? (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-foreground">
              <Icon className="size-4.5" />
            </span>
          ) : (
            (icon as ReactNode)
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="m-0 min-w-0 break-words font-semibold text-base">{title}</h2>
              {status}
            </div>
            {sub ? <div className="break-words text-muted-foreground text-sm">{sub}</div> : null}
          </div>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-1.5 max-lg:pl-13">{actions}</div>
        ) : null}
      </div>
      {items.length ? (
        <dl
          className={cn(
            "m-0 mt-3 grid gap-x-6 gap-y-1.5 lg:gap-y-3 lg:pl-13",
            "lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]",
          )}
        >
          {items.map((item) => (
            <div key={item.label} className="flex min-w-0 gap-3 lg:block">
              <dt className="w-22 shrink-0 text-muted-foreground text-sm lg:w-auto lg:text-xs">
                {item.label}
              </dt>
              <dd className="m-0 min-w-0 break-words text-sm lg:mt-0.5">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}
