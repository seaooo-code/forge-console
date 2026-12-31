import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { BranchPicker } from "@/components/common/BranchPicker";
import { Field } from "@/components/common/Field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ModuleRecord } from "@/types/modules";

import {
  createTestPlan,
  TestPlanAPIError,
  type TestPlanDetail,
  type TestPlanMemberConflict,
  type TestPlanRecord,
  testPlansRootQueryKey,
} from "../api";
import type { ModuleTestPlanFormState } from "../types";
import { expiresAtAfterDays, parseTestPlanMembers } from "../utils";
import { TestPlanConflictDialog } from "./TestPlanConflictDialog";

type ModuleTestPlanFormProps = {
  environment: RuntimeEnvironment;
  module: ModuleRecord;
  openTestPlans: TestPlanDetail[];
  onCancel: () => void;
  onCreated: (plan: TestPlanRecord) => void;
  onDirtyChange: (isDirty: boolean) => void;
};

/** 在线上现状里直接为一个模块建提测单：名称、分支、账号和有效期一次填完。 */
export function ModuleTestPlanForm({
  environment,
  module,
  onCancel,
  onCreated,
  onDirtyChange,
  openTestPlans,
}: ModuleTestPlanFormProps) {
  const queryClient = useQueryClient();
  const [conflicts, setConflicts] = useState<TestPlanMemberConflict[] | null>(null);
  const {
    control,
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    setError,
  } = useForm<ModuleTestPlanFormState>({
    defaultValues: { branch: "", members: "", name: "", ttlDays: "7" },
  });

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

  const submit = (resolveConflicts: boolean) =>
    handleSubmit(async (form) => {
      try {
        const result = await createTestPlan({
          applicationId: module.applicationId,
          environment: environment.id,
          expiresAt: expiresAtAfterDays(form.ttlDays),
          items: [{ branch: form.branch.trim(), mode: "follow", moduleId: module.id }],
          members: parseTestPlanMembers(form.members).members,
          name: form.name.trim(),
          resolveConflicts,
        });
        await queryClient.invalidateQueries({ queryKey: testPlansRootQueryKey });
        onCreated(result.testPlan);
      } catch (cause) {
        const found = cause instanceof TestPlanAPIError ? cause.memberConflicts : null;
        if (found && !resolveConflicts) setConflicts(found);
        else setError("root", { message: cause instanceof Error ? cause.message : "创建失败" });
      }
    });

  return (
    <form className="flex flex-col gap-4" onSubmit={submit(false)}>
      <h3 className="m-0 font-semibold text-base">新建提测单</h3>
      <Field error={errors.name?.message} htmlFor="module-test-plan-name" label="测什么">
        <Input
          aria-invalid={Boolean(errors.name)}
          autoComplete="off"
          id="module-test-plan-name"
          maxLength={100}
          placeholder="例如：充电页改版"
          {...register("name", {
            validate: (value) => (value.trim() ? true : "写一下测什么，方便别人认出来"),
          })}
        />
      </Field>
      <Field
        error={errors.branch?.message}
        hint="这个分支有新的成功构建时，名单里的人自动换过去。"
        htmlFor="module-test-plan-branch"
        label="用哪个分支的构建"
      >
        <Controller
          control={control}
          name="branch"
          rules={{
            validate: (value) => {
              const branch = value.trim();
              if (!branch) return "选一个分支";
              const taken = openTestPlans.find(
                (plan) =>
                  plan.testPlan.environment === environment.id &&
                  plan.items.some((item) => item.moduleId === module.id && item.branch === branch),
              );
              return taken
                ? `这个分支已经在「${taken.testPlan.name}」里，请到那张提测单里加账号`
                : true;
            },
          }}
          render={({ field }) => (
            <BranchPicker
              defaultBranch={module.defaultBranch}
              id="module-test-plan-branch"
              invalid={Boolean(errors.branch)}
              moduleId={module.id}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
            />
          )}
        />
      </Field>
      <Field
        error={errors.members?.message}
        hint="每行一个，后面可以加备注"
        htmlFor="module-test-plan-members"
        label="给哪些账号"
      >
        <Textarea
          aria-invalid={Boolean(errors.members)}
          className="min-h-22"
          id="module-test-plan-members"
          placeholder={"1001 测试号 1\n1002"}
          {...register("members", {
            validate: (value) => {
              const parsed = parseTestPlanMembers(value);
              if (parsed.invalidLines.length) {
                return `第 ${parsed.invalidLines.join("、")} 行格式不对，账号只能用字母、数字和 . _ -`;
              }
              return parsed.members.length > 0 ? true : "至少填一个账号";
            },
          })}
        />
      </Field>
      <Field label="多久后失效">
        <Controller
          control={control}
          name="ttlDays"
          render={({ field }) => (
            <Tabs onValueChange={field.onChange} value={field.value}>
              <TabsList aria-label="多久后失效" className="w-full">
                {["3", "7", "14", "30"].map((days) => (
                  <TabsTrigger key={days} value={days}>
                    {days} 天
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}
        />
      </Field>
      {errors.root ? <Alert variant="danger">{errors.root.message}</Alert> : null}
      <div className="flex gap-2 [&>*]:flex-1">
        <Button disabled={isSubmitting} onClick={onCancel} type="button" variant="outline">
          取消
        </Button>
        <Button loading={isSubmitting} type="submit">
          创建
        </Button>
      </div>
      <TestPlanConflictDialog
        conflicts={conflicts}
        isPending={isSubmitting}
        moduleNames={{ [module.id]: module.name }}
        onCancel={() => setConflicts(null)}
        onConfirm={() => {
          setConflicts(null);
          void submit(true)();
        }}
      />
    </form>
  );
}
