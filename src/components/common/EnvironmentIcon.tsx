import {
  Box,
  ClipboardCheck,
  Code2,
  Eye,
  FlaskConical,
  GitMerge,
  Layers3,
  type LucideIcon,
  Rocket,
} from "lucide-react";

import type { APISchemas } from "@/api/client";
import { cn } from "@/lib/utils";

type Environment = APISchemas["Environment"];
type EnvironmentIcon = Environment["icon"];

const environmentIconComponents: Record<EnvironmentIcon, LucideIcon> = {
  acceptance: ClipboardCheck,
  development: Code2,
  integration: GitMerge,
  preview: Eye,
  production: Rocket,
  sandbox: Box,
  staging: Layers3,
  test: FlaskConical,
};

export function EnvironmentIconGlyph({
  className,
  icon,
  label,
}: {
  className?: string;
  icon: EnvironmentIcon;
  label?: string;
}) {
  const Icon = environmentIconComponents[icon] ?? Box;
  return label ? (
    <Icon aria-label={label} className={className} role="img" />
  ) : (
    <Icon aria-hidden="true" className={className} />
  );
}

/** 环境图标块：图标和颜色都来自环境设置，全站一致。 */
export function EnvironmentIconTile({
  className,
  icon,
  label,
  tone,
}: Pick<Environment, "icon" | "tone"> & { className?: string; label?: string }) {
  return (
    <span
      data-env-tone={tone}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg bg-env-fill text-background",
        className,
      )}
    >
      <EnvironmentIconGlyph className="size-5" icon={icon} label={label} />
    </span>
  );
}

/** 行内环境名：图标加环境名，用环境自己的颜色。 */
export function EnvironmentLabel({
  className,
  environment,
  suffix = "",
}: {
  className?: string;
  environment: Pick<Environment, "icon" | "name" | "tone">;
  suffix?: string;
}) {
  return (
    <span
      data-env-tone={environment.tone}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap font-medium text-env",
        className,
      )}
    >
      <EnvironmentIconGlyph className="size-3.5 shrink-0" icon={environment.icon} />
      {environment.name}
      {suffix}
    </span>
  );
}
