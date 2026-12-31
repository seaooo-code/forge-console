import type { ReactNode } from "react";

import type { APISchemas } from "@/api/client";
import { cn } from "@/lib/utils";

type EnvironmentTone = APISchemas["Environment"]["tone"];

type EnvironmentBadgeProps = {
  children?: ReactNode;
  className?: string;
  environment: string;
  tone?: EnvironmentTone;
};

const environmentTones: EnvironmentTone[] = ["amber", "blue", "emerald", "rose", "sky"];

export function EnvironmentBadge({
  children,
  className,
  environment,
  tone,
}: EnvironmentBadgeProps) {
  // 调用方没有环境配置的 tone 时，按 code 稳定取色，避免依赖写死的环境列表。
  const resolvedTone =
    tone ??
    environmentTones[
      [...environment].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) %
        environmentTones.length
    ];

  return (
    <span
      data-env-tone={environment ? resolvedTone : undefined}
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 font-medium text-xs leading-none",
        environment ? "bg-env-soft text-env" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {children ?? environment}
    </span>
  );
}
