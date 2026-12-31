import { Input } from "@/components/ui/input";

/** 比例输入：滑杆和数字框联动，取 0 到 max 之间的整数。 */
export function PercentageInput({
  id,
  max = 100,
  onChange,
  value,
}: {
  id: string;
  max?: number;
  onChange: (value: number) => void;
  value: number;
}) {
  const update = (next: number) =>
    onChange(Math.min(max, Math.max(0, Math.round(Number.isNaN(next) ? 0 : next))));

  return (
    <div className="flex items-center gap-3">
      <input
        aria-label="拖动调整比例"
        className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
        max={max}
        min={0}
        onChange={(event) => update(event.target.valueAsNumber)}
        type="range"
        value={value}
      />
      <Input
        className="w-20 text-right tabular-nums"
        id={id}
        inputMode="numeric"
        max={max}
        min={0}
        onChange={(event) => update(event.target.valueAsNumber)}
        type="number"
        value={String(value)}
      />
      <span className="text-sm">%</span>
    </div>
  );
}
