import { Check } from "lucide-react";

import { EnvironmentIconGlyph } from "@/components/common/EnvironmentIcon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { environmentIconOptions, toneOptions } from "../constants";
import type { EnvironmentCardTone, EnvironmentIcon } from "../types";

export function EnvironmentIconPicker({
  onChange,
  value,
}: {
  onChange: (value: EnvironmentIcon) => void;
  value: EnvironmentIcon;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {environmentIconOptions.map((option) => {
        const isSelected = option.value === value;
        return (
          <Button
            key={option.value}
            aria-label={option.label}
            aria-pressed={isSelected}
            className={cn(
              "relative h-16 flex-col gap-1.5 rounded-2xl px-2",
              isSelected && "ring-2 ring-primary",
            )}
            onClick={() => onChange(option.value)}
            type="button"
            variant="outline"
          >
            <EnvironmentIconGlyph className="size-5" icon={option.value} />
            <span className="text-xs">{option.label}</span>
            {isSelected ? (
              <Check
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 size-3 text-primary"
              />
            ) : null}
          </Button>
        );
      })}
    </div>
  );
}

export function EnvironmentTonePicker({
  onChange,
  value,
}: {
  onChange: (value: EnvironmentCardTone) => void;
  value: EnvironmentCardTone;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {toneOptions.map((option) => {
        const isSelected = option.value === value;
        return (
          <Button
            key={option.value}
            aria-label={option.label}
            aria-pressed={isSelected}
            className={cn("relative h-11 justify-start px-3", isSelected && "ring-2 ring-primary")}
            onClick={() => onChange(option.value)}
            type="button"
            variant="outline"
          >
            <span
              aria-label={`${option.label}色块`}
              className="size-4 rounded-full bg-env-fill"
              data-env-tone={option.value}
              role="img"
            />
            <span className="text-xs">{option.label}</span>
            {isSelected ? (
              <Check aria-hidden="true" className="absolute right-2 size-3 text-primary" />
            ) : null}
          </Button>
        );
      })}
    </div>
  );
}
