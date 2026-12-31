import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FilterPillsProps<TId extends string> = {
  items: { count?: number | string; icon?: LucideIcon; id: TId; label: string }[];
  onChange: (id: TId) => void;
  value: TId;
};

/** 标题下的一排筛选，数字是符合条件的条数，选中的一项是黑色。放在 PageFrame 的 filters 里。 */
export function FilterPills<TId extends string>({ items, onChange, value }: FilterPillsProps<TId>) {
  return items.map((item) => {
    const isActive = item.id === value;
    const Icon = item.icon;
    return (
      <Button
        key={item.id}
        aria-pressed={isActive}
        className={cn("tabular-nums", !isActive && "max-lg:bg-background dark:max-lg:bg-secondary")}
        onClick={() => onChange(item.id)}
        size="lg"
        type="button"
        variant={isActive ? "default" : "secondary"}
      >
        {Icon ? <Icon /> : null}
        {item.label}
        {item.count === undefined ? "" : ` ${item.count}`}
      </Button>
    );
  });
}
