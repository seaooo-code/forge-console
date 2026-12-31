import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

const alertVariants = cva("flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm", {
  variants: {
    variant: {
      default: "bg-secondary text-foreground",
      info: "bg-info-soft text-foreground [&>svg]:text-info",
      success: "bg-success/12 text-foreground [&>svg]:text-success",
      warning: "bg-route-percentage-soft text-foreground [&>svg]:text-warning",
      danger: "bg-destructive-soft text-foreground [&>svg]:text-destructive",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

const variantIcons: Record<
  NonNullable<VariantProps<typeof alertVariants>["variant"]>,
  LucideIcon
> = {
  default: Info,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

type AlertProps = React.ComponentProps<"div"> &
  VariantProps<typeof alertVariants> & {
    /** 右侧的操作按钮，手机上换到下一行。 */
    action?: React.ReactNode;
    icon?: boolean;
  };

/**
 * Inline status message used across the console for success / warning / danger /
 * info feedback. Colors are driven by semantic tokens so it follows light/dark.
 */
function Alert({ action, className, variant, icon = true, children, ...props }: AlertProps) {
  const Icon = variantIcons[variant ?? "default"];

  return (
    <div role="status" className={cn(alertVariants({ variant }), className)} {...props}>
      {icon ? <Icon className="mt-1 size-4 shrink-0" /> : null}
      <div
        className={cn(
          "min-w-0 flex-1 leading-6",
          action && "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
        )}
      >
        {action ? <div className="min-w-0 flex-1 basis-60">{children}</div> : children}
        {action}
      </div>
    </div>
  );
}

export { Alert, alertVariants };
