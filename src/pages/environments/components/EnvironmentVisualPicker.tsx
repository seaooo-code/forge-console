import {
  Check,
  Cloud,
  FlaskConical,
  Globe2,
  Laptop,
  type LucideIcon,
  Rocket,
  Server,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { environmentIconOptions, toneOptions } from "../constants";
import type { EnvironmentCardTone, EnvironmentIcon } from "../types";

const environmentIconComponents: Record<EnvironmentIcon, LucideIcon> = {
  cloud: Cloud,
  "flask-conical": FlaskConical,
  "globe-2": Globe2,
  laptop: Laptop,
  rocket: Rocket,
  server: Server,
  "shield-check": ShieldCheck,
  smartphone: Smartphone,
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
  const Icon = environmentIconComponents[icon];
  return label ? (
    <Icon aria-label={label} className={className} role="img" />
  ) : (
    <Icon aria-hidden="true" className={className} />
  );
}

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
              "relative h-16 flex-col gap-1.5 px-2",
              isSelected && "bg-primary/8 ring-2 ring-primary/60",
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
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {toneOptions.map((option) => {
        const isSelected = option.value === value;
        return (
          <Button
            key={option.value}
            aria-label={option.label}
            aria-pressed={isSelected}
            className={cn(
              "relative h-11 justify-start px-3",
              isSelected && "bg-primary/8 ring-2 ring-primary/60",
            )}
            onClick={() => onChange(option.value)}
            type="button"
            variant="outline"
          >
            <span
              aria-label={`${option.label}色块`}
              className={cn("size-4 rounded-full shadow-edge", option.swatchClass)}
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
