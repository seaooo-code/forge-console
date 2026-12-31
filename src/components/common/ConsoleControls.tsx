import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type ConsoleSearchInputProps = {
  className?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  value?: string;
};

export function ConsoleSearchInput({
  className,
  onChange,
  placeholder = "搜索...",
  value,
}: ConsoleSearchInputProps) {
  return (
    <div
      className={cn(
        "flex h-9 min-w-60 items-center gap-2 rounded-full bg-muted px-3.5 text-muted-foreground max-lg:h-11",
        className,
      )}
    >
      <Search className="size-4 shrink-0" />
      <Input
        className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-sm shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
      />
    </div>
  );
}
