import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 max-lg:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "bg-secondary text-foreground hover:bg-primary-soft",
        secondary: "bg-secondary text-secondary-foreground hover:bg-primary-soft",
        ghost: "hover:bg-hover hover:text-foreground",
        link: "text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-current",
        /** Quiet fill in danger color. For tertiary "danger" actions. */
        "danger-outline": "bg-secondary text-destructive hover:bg-destructive-soft",
      },
      size: {
        default: "h-9 px-4 text-sm",
        sm: "h-8 px-3.5 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-10 px-5 text-sm",
        icon: "size-9 max-lg:min-w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** When true, shows a spinner in place of any leading icon and disables the button. */
    loading?: boolean;
  };

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";

  // When asChild + loading, we can't replace children (Slot is single-child), so
  // we wrap with disabled and let the caller decide.
  const inner = loading ? (
    <>
      <LoaderCircle className="size-4 animate-spin" />
      {children}
    </>
  ) : (
    children
  );

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "default"}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || loading}
      {...props}
    >
      {inner}
    </Comp>
  );
}

export { Button, buttonVariants };
