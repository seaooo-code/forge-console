import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RuntimeEnvironment } from "@/pages/environments";

import { emptySelectValue } from "../constants";

/** 变量用在哪个环境，空字符串表示全部环境。 */
export function VariableEnvironmentSelect({
  disabled,
  environments,
  id,
  onChange,
  value,
}: {
  disabled?: boolean;
  environments: RuntimeEnvironment[];
  id: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <Select
      disabled={disabled}
      onValueChange={(next) => onChange(next === emptySelectValue ? "" : next)}
      value={value || emptySelectValue}
    >
      <SelectTrigger className="w-full" id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={emptySelectValue}>全部环境</SelectItem>
        {environments.map((environment) => (
          <SelectItem key={environment.id} value={environment.id}>
            {environment.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
