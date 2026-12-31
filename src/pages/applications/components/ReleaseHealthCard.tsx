import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { CheckField } from "@/components/common/CheckField";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EnvironmentName } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";

import {
  fetchReleaseHealthPolicies,
  type ReleaseHealthPolicy,
  releaseHealthPoliciesQueryKey,
  updateReleaseHealthPolicy,
} from "../api/release-health-policies";
import type { ReleaseHealthPolicyFormState } from "../types";
import { describeHealthPolicy, toHealthPolicyFormState } from "../utils";

const numberFields = [
  { label: "启动失败率超过多少算异常（%）", max: 100, min: 0.1, name: "maxFailurePercent" },
  {
    hint: "灰度的失败率要比全量高出这么多，才算是新版本的问题",
    label: "灰度要比全量高出多少（%）",
    max: 100,
    min: 0,
    name: "minDeltaPercent",
  },
  {
    isInteger: true,
    label: "统计最近多少分钟",
    max: 1440,
    min: 5,
    name: "windowMinutes",
  },
  {
    hint: "人太少时失败率不准，先不判断",
    isInteger: true,
    label: "至少多少人启动过才判断",
    max: 1_000_000,
    min: 1,
    name: "minUsers",
  },
] as const;

/** 发布健康：每个环境一条检查规则。 */
export function ReleaseHealthCard({
  applicationSlug,
  canManage,
}: {
  applicationSlug: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const queryKey = releaseHealthPoliciesQueryKey(applicationSlug);
  const { data: policies, error } = useQuery({
    queryFn: () => fetchReleaseHealthPolicies(applicationSlug),
    queryKey,
  });
  const [editing, setEditing] = useState<ReleaseHealthPolicy | null>(null);

  return (
    <SectionCard title="发布健康">
      <p className="m-0 mb-3 text-muted-foreground text-sm">
        App 会上报每次启动是否成功。灰度版本明显比全量差时，可以自动停掉灰度。
      </p>
      {error ? <Alert variant="danger">{error.message}</Alert> : null}
      <ul className="m-0 grid list-none gap-2 p-0">
        {policies?.map((policy) => (
          <li
            className="flex items-center gap-2 rounded-xl bg-background py-2 pr-1.5 pl-3.5 text-sm"
            key={policy.environment}
          >
            <div className="min-w-0 flex-1">
              <EnvironmentName
                environmentId={policy.environment}
                fallback={policy.environmentName}
              />
              <p className="m-0 mt-0.5 text-muted-foreground text-xs">
                {describeHealthPolicy(policy)}
              </p>
            </div>
            {canManage ? (
              <Button
                aria-label={`修改${policy.environmentName}的健康检查`}
                onClick={() => setEditing(policy)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Pencil />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {editing ? (
        <ReleaseHealthDialog
          onClose={() => setEditing(null)}
          onSubmit={async (form) => {
            const updated = await updateReleaseHealthPolicy(applicationSlug, editing.environment, {
              autoStopGray: form.autoStopGray,
              enabled: form.enabled,
              maxFailureRate: form.maxFailurePercent / 100,
              minDelta: form.minDeltaPercent / 100,
              minUsers: form.minUsers,
              windowMinutes: form.windowMinutes,
            });
            queryClient.setQueryData(queryKey, updated);
            setEditing(null);
            showToast(`${editing.environmentName}的健康检查已保存`);
          }}
          policy={editing}
        />
      ) : null}
    </SectionCard>
  );
}

function ReleaseHealthDialog({
  onClose,
  onSubmit,
  policy,
}: {
  onClose: () => void;
  onSubmit: (form: ReleaseHealthPolicyFormState) => Promise<void>;
  policy: ReleaseHealthPolicy;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<ReleaseHealthPolicyFormState>({ defaultValues: toHealthPolicyFormState(policy) });
  const isEnabled = useWatch({ control, name: "enabled" });

  return (
    <FormDialog
      className="max-w-md"
      isOpen
      labelledBy="release-health-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        noValidate
        onSubmit={handleSubmit(async (form) => {
          setSubmitError("");
          try {
            // 关掉检查时阈值不再校验，沿用原来的值。
            await onSubmit(
              form.enabled ? form : { ...toHealthPolicyFormState(policy), enabled: false },
            );
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
          }
        })}
      >
        <FormDialogHeader
          title={`${policy.environmentName}的健康检查`}
          titleId="release-health-title"
        />
        <FormDialogBody className="space-y-5">
          <Controller
            control={control}
            name="enabled"
            render={({ field }) => (
              <CheckField
                checked={field.value}
                hint="App 没有接入启动上报时，开启了也不会判断"
                id="release-health-enabled"
                label="开启检查"
                onChange={field.onChange}
              />
            )}
          />
          {isEnabled ? (
            <>
              {numberFields.map((item) => (
                <Field
                  error={errors[item.name]?.message}
                  hint={"hint" in item ? item.hint : undefined}
                  htmlFor={`release-health-${item.name}`}
                  key={item.name}
                  label={item.label}
                >
                  <Input
                    aria-invalid={errors[item.name] ? true : undefined}
                    id={`release-health-${item.name}`}
                    inputMode="decimal"
                    step="any"
                    type="number"
                    {...register(item.name, {
                      validate: (value) =>
                        (value >= item.min &&
                          value <= item.max &&
                          (!("isInteger" in item) || Number.isInteger(value))) ||
                        `请填 ${item.min} 到 ${item.max} 之间的${"isInteger" in item ? "整数" : "数"}`,
                      valueAsNumber: true,
                    })}
                  />
                </Field>
              ))}
              <Controller
                control={control}
                name="autoStopGray"
                render={({ field }) => (
                  <CheckField
                    checked={field.value}
                    hint="全量版本异常时只提醒，不会自动停"
                    id="release-health-auto-stop"
                    label="异常时自动停止灰度"
                    onChange={field.onChange}
                  />
                )}
              />
            </>
          ) : null}
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            保存
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
