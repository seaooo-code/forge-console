import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Radix Select 不接受空字符串作为选项值，「全部」用这个值代替。 */
const allValue = "__all__";

type FilterSelectProps<TValue extends string> = {
  /** 不筛选时显示的文字，例如「全部模块」。 */
  allLabel: string;
  className?: string;
  onChange: (value: TValue | "") => void;
  options: { label: string; value: TValue }[];
  value: TValue | "";
};

/** 列表页的下拉筛选，选中「全部」就是清除。 */
export function FilterSelect<TValue extends string>({
  allLabel,
  className,
  onChange,
  options,
  value,
}: FilterSelectProps<TValue>) {
  return (
    <Select
      value={value || allValue}
      onValueChange={(next) => onChange(next === allValue ? "" : (next as TValue))}
    >
      <SelectTrigger
        aria-label={`${allLabel.replace("全部", "")}筛选`}
        className={cn(
          "h-10 w-auto min-w-28 max-w-52 gap-2 px-4 font-medium max-lg:h-11 max-lg:max-w-none max-lg:flex-1",
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={allValue}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
