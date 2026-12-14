import { Field } from "@/components/common/Field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type UpdateMode, updateModeOptions } from "@/constants";

// Radix Select 不接受空字符串作为选项值，「跟随环境默认」在下拉里用这个占位值表示。
const environmentDefaultValue = "__environment__";

/**
 * 发布弹窗里的「生效方式」选择，规则见 forge-server/docs/client-protocol.md 第 4 节。
 * value 为空字符串表示跟随环境的默认生效方式。
 */
export function ReleaseUpdateModeField({
  id,
  onChange,
  value,
}: {
  id: string;
  onChange: (mode: UpdateMode | "") => void;
  value: UpdateMode | "";
}) {
  const selected = updateModeOptions.find((option) => option.value === value);
  return (
    <Field
      label="生效方式"
      htmlFor={id}
      hint={selected?.description ?? "使用环境里配置的默认生效方式，可在「环境」里修改。"}
    >
      <Select
        value={value || environmentDefaultValue}
        onValueChange={(next) =>
          onChange(next === environmentDefaultValue ? "" : (next as UpdateMode))
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={environmentDefaultValue}>跟随环境默认</SelectItem>
          {updateModeOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
