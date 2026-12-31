import { Button } from "@/components/ui/button";

type PercentageFieldProps = {
  onChange: (value: number) => void;
  value: number;
};

const quickPicks = [5, 10, 20, 50];

/** 灰度比例：拖动或点常用值。0% 和 100% 有单独的操作（停止灰度、转为全量），这里不给。 */
export function PercentageField({ onChange, value }: PercentageFieldProps) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <input
          aria-label="灰度比例"
          className="h-11 min-w-0 flex-1 cursor-pointer accent-foreground"
          max={99}
          min={1}
          onChange={(event) => onChange(Number(event.target.value))}
          type="range"
          value={value}
        />
        <b className="w-14 text-right font-semibold text-xl tabular-nums">{value}%</b>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {quickPicks.map((pick) => (
          <Button
            key={pick}
            aria-pressed={pick === value}
            className="px-0 tabular-nums"
            onClick={() => onChange(pick)}
            size="sm"
            type="button"
            variant={pick === value ? "default" : "secondary"}
          >
            {pick}%
          </Button>
        ))}
      </div>
    </div>
  );
}
