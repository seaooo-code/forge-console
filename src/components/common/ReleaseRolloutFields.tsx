import { type Control, Controller, type FieldErrors, type Path } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { ReleaseRolloutFormState } from "@/types/releases";
import { parseReleaseRolloutSteps, releaseRolloutLimits } from "@/utils";

/**
 * 比例灰度的分阶段放量字段：开关、各步比例、每步观察时长。开启后灰度初始比例取第一步。
 * 规则见 forge-server/docs/release-rollouts.md。
 */
export function ReleaseRolloutFields<T extends ReleaseRolloutFormState>({
  control,
  enabled,
  errors,
  idPrefix,
}: {
  control: Control<T>;
  enabled: boolean;
  errors: FieldErrors<ReleaseRolloutFormState>;
  idPrefix: string;
}) {
  return (
    <div className="space-y-4 rounded-xl bg-muted/40 p-4">
      <Controller
        control={control}
        name={"rolloutEnabled" as Path<T>}
        render={({ field }) => (
          <div className="flex items-start gap-2.5">
            <Checkbox
              id={`${idPrefix}-rollout-enabled`}
              checked={field.value === true}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              className="mt-0.5"
            />
            <label htmlFor={`${idPrefix}-rollout-enabled`} className="space-y-0.5">
              <span className="block font-medium text-foreground text-sm">分阶段自动放量</span>
              <span className="block text-muted-foreground text-xs leading-5">
                每一步观察一段时间，发布健康判定确认健康后自动加大比例；不能确认健康时停在当前比例。走完最后一步后由人确认转全量。
              </span>
            </label>
          </div>
        )}
      />

      {enabled ? (
        <>
          <Field
            label="各步比例（%）"
            htmlFor={`${idPrefix}-rollout-steps`}
            hint="用逗号分隔，从小到大，第一步就是初始比例"
            error={errors.rolloutSteps?.message}
          >
            <Controller
              control={control}
              name={"rolloutSteps" as Path<T>}
              rules={{
                validate: (value, form) => {
                  if (!form.rolloutEnabled) {
                    return true;
                  }
                  const parsed = parseReleaseRolloutSteps(String(value));
                  return "error" in parsed ? parsed.error : true;
                },
              }}
              render={({ field }) => (
                <Input
                  id={`${idPrefix}-rollout-steps`}
                  placeholder="1, 10, 50"
                  value={String(field.value ?? "")}
                  onChange={field.onChange}
                />
              )}
            />
          </Field>
          <Field
            label="每步至少观察（分钟）"
            htmlFor={`${idPrefix}-rollout-interval`}
            hint="到时间后检查发布健康，健康才进入下一步"
            error={errors.rolloutIntervalMinutes?.message}
          >
            <Controller
              control={control}
              name={"rolloutIntervalMinutes" as Path<T>}
              rules={{
                validate: (value, form) =>
                  !form.rolloutEnabled ||
                  (Number.isInteger(value) &&
                    Number(value) >= releaseRolloutLimits.minIntervalMinutes &&
                    Number(value) <= releaseRolloutLimits.maxIntervalMinutes) ||
                  `请填写 ${releaseRolloutLimits.minIntervalMinutes} 到 ${releaseRolloutLimits.maxIntervalMinutes} 之间的整数`,
              }}
              render={({ field }) => (
                <Input
                  id={`${idPrefix}-rollout-interval`}
                  type="number"
                  min={releaseRolloutLimits.minIntervalMinutes}
                  max={releaseRolloutLimits.maxIntervalMinutes}
                  value={Number.isNaN(field.value) ? "" : String(field.value)}
                  onChange={(event) => field.onChange(event.target.valueAsNumber)}
                  className="w-32"
                />
              )}
            />
          </Field>
        </>
      ) : null}
    </div>
  );
}
