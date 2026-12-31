import type { ReactNode, Ref } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** 带说明的勾选项，点文字也能勾选。 */
export function CheckField({
  checked,
  className,
  disabled,
  hint,
  id,
  inputRef,
  label,
  onChange,
}: {
  checked: boolean;
  className?: string;
  disabled?: boolean;
  hint?: ReactNode;
  id: string;
  inputRef?: Ref<HTMLButtonElement>;
  label: ReactNode;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 items-center gap-3 text-sm lg:min-h-8",
        disabled ? "opacity-60" : "cursor-pointer",
        className,
      )}
      htmlFor={id}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        id={id}
        ref={inputRef}
        onCheckedChange={(next) => onChange(next === true)}
      />
      <span className="min-w-0">
        {label}
        {hint ? <span className="block text-muted-foreground text-xs">{hint}</span> : null}
      </span>
    </label>
  );
}
