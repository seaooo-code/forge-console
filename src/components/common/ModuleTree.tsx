import { AppWindow, Blocks } from "lucide-react";

import { cn } from "@/lib/utils";

/** 模块图标：Common 模块是黑底积木，依赖它的模块是浅底窗口。 */
export function ModuleIcon({ isCommon }: { isCommon: boolean }) {
  const Icon = isCommon ? Blocks : AppWindow;
  return (
    <span
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-lg",
        isCommon ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </span>
  );
}

/** 从 Common 模块接到依赖它的模块的连线。放在 relative 容器里，left 是竖线的位置。 */
export function DependencyLine({ isLast, left }: { isLast: boolean; left: number }) {
  return (
    <>
      <i
        aria-hidden="true"
        className="absolute top-0 h-1/2 w-4 rounded-bl-[10px] border-route-full-bar border-b-2 border-l-2"
        style={{ left }}
      />
      {isLast ? null : (
        <i
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-0.5 bg-route-full-bar"
          style={{ left }}
        />
      )}
    </>
  );
}
