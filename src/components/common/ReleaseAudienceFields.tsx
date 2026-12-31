import { type Control, Controller, type FieldErrors, useWatch } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { PercentageInput } from "@/components/common/PercentageInput";
import { ReleaseRolloutFields } from "@/components/common/ReleaseRolloutFields";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { BuildReleaseFormState } from "@/types/releases";

/** 发布表单里的「发给谁」：全部用户，或者一部分用户加放量方式。 */
export function ReleaseAudienceFields({
  control,
  errors,
  idPrefix,
}: {
  control: Control<BuildReleaseFormState>;
  errors: FieldErrors<BuildReleaseFormState>;
  idPrefix: string;
}) {
  const [releaseType, isRolloutEnabled] = useWatch({
    control,
    name: ["releaseType", "rolloutEnabled"],
  });

  return (
    <>
      <Field label="发给谁">
        <Controller
          control={control}
          name="releaseType"
          render={({ field }) => (
            <Tabs onValueChange={field.onChange} value={field.value}>
              <TabsList aria-label="发给谁" className="w-full">
                <TabsTrigger value="full">全部用户</TabsTrigger>
                <TabsTrigger value="gray">一部分用户</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        />
      </Field>

      {releaseType === "gray" ? (
        <ReleaseRolloutFields
          control={control}
          enabled={isRolloutEnabled}
          errors={errors}
          idPrefix={idPrefix}
        />
      ) : null}

      {releaseType === "gray" && !isRolloutEnabled ? (
        <Field
          error={errors.grayPercentage?.message}
          htmlFor={`${idPrefix}-gray-percentage`}
          label="先发给多少用户"
        >
          <Controller
            control={control}
            name="grayPercentage"
            render={({ field }) => (
              <PercentageInput
                id={`${idPrefix}-gray-percentage`}
                max={99}
                onChange={field.onChange}
                value={field.value}
              />
            )}
          />
        </Field>
      ) : null}
    </>
  );
}
