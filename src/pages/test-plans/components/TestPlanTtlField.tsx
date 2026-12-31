import { Field } from "@/components/common/Field";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { testPlanTtlDayOptions } from "../constants";

/** 新建提测单时选有效期。 */
export function TestPlanTtlField({
  onChange,
  value,
}: {
  onChange: (days: string) => void;
  value: string;
}) {
  return (
    <Field label="多久后失效">
      <Tabs onValueChange={onChange} value={value}>
        <TabsList aria-label="多久后失效" className="w-full">
          {testPlanTtlDayOptions.map((days) => (
            <TabsTrigger key={days} value={days}>
              {days} 天
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </Field>
  );
}
