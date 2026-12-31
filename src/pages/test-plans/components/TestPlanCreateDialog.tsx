import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";

import { applicationScopeOptionsQueryKey, fetchApplicationScopeOptions } from "@/api/applications";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EnvironmentName,
  environmentsSnapshotQueryKey,
  fetchEnvironmentsSnapshot,
} from "@/pages/environments";

import {
  createTestPlan,
  TestPlanAPIError,
  type TestPlanDetail,
  type TestPlanMemberConflict,
  testPlansRootQueryKey,
} from "../api";
import type { TestPlanCreateFormState } from "../types";
import { expiresAtAfterDays, validateTestPlanLink } from "../utils";
import { TestPlanConflictDialog } from "./TestPlanConflictDialog";
import { TestPlanTtlField } from "./TestPlanTtlField";

type TestPlanCreateDialogProps = {
  /** 当前选中的应用，为空时在表单里选。 */
  applicationId: string;
  onClose: () => void;
  onCreated: (id: string) => void;
  /** 照已有的提测单新建：模块、分支和账号一起带过去。 */
  source?: TestPlanDetail;
};

/** 新建提测单：先填基本信息，模块和账号进入详情页后再添加。 */
export function TestPlanCreateDialog({
  applicationId,
  onClose,
  onCreated,
  source,
}: TestPlanCreateDialogProps) {
  const queryClient = useQueryClient();
  const [conflicts, setConflicts] = useState<TestPlanMemberConflict[] | null>(null);
  const { data: applications = [] } = useQuery({
    enabled: !applicationId,
    queryFn: fetchApplicationScopeOptions,
    queryKey: applicationScopeOptionsQueryKey,
  });
  const { data: environmentSnapshot } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const environments = environmentSnapshot?.environments.filter((env) => env.allowTestPlans);
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setError,
  } = useForm<TestPlanCreateFormState>({
    defaultValues: {
      applicationId,
      environment: source?.testPlan.environment ?? "",
      link: source?.testPlan.link ?? "",
      name: source?.testPlan.name ?? "",
      ttlDays: "7",
    },
  });

  const submit = (resolveConflicts: boolean) =>
    handleSubmit(async (form) => {
      try {
        const result = await createTestPlan({
          applicationId: form.applicationId,
          environment: form.environment,
          expiresAt: expiresAtAfterDays(form.ttlDays),
          // 换一张新单时重新跟随分支，旧单固定的构建不带过来。
          items: source?.items.map(({ branch, moduleId }) => ({
            branch,
            mode: "follow",
            moduleId,
          })),
          link: form.link.trim(),
          members: source?.members.map(({ note, userId }) => ({ note, userId })),
          name: form.name.trim(),
          resolveConflicts,
        });
        await queryClient.invalidateQueries({ queryKey: testPlansRootQueryKey });
        onCreated(result.testPlan.id);
      } catch (cause) {
        const found = cause instanceof TestPlanAPIError ? cause.memberConflicts : null;
        if (found && !resolveConflicts) setConflicts(found);
        else setError("root", { message: cause instanceof Error ? cause.message : "创建失败" });
      }
    });

  return (
    <>
      <FormDialog
        describedBy="test-plan-create-description"
        isOpen
        labelledBy="test-plan-create-title"
        onClose={isSubmitting ? undefined : onClose}
      >
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit(false)}>
          <FormDialogHeader
            description={
              source
                ? `照「${source.testPlan.name}」新建，${source.items.length} 个模块和 ${source.members.length} 个账号会一起带过去。`
                : "一个需求一张，建好后再加模块和测试账号。"
            }
            descriptionId="test-plan-create-description"
            title="新建提测单"
            titleId="test-plan-create-title"
          />
          <FormDialogBody className="space-y-5">
            <Field error={errors.name?.message} htmlFor="test-plan-name" label="测什么">
              <Input
                aria-invalid={Boolean(errors.name)}
                autoComplete="off"
                id="test-plan-name"
                maxLength={100}
                placeholder="例如：充电页改版"
                {...register("name", {
                  validate: (value) => (value.trim() ? true : "写一下测什么，方便别人认出来"),
                })}
              />
            </Field>
            {applicationId ? null : (
              <Field
                error={errors.applicationId?.message}
                htmlFor="test-plan-application"
                label="应用"
              >
                <Controller
                  control={control}
                  name="applicationId"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger className="w-full" id="test-plan-application" ref={field.ref}>
                        <SelectValue placeholder="选择应用" />
                      </SelectTrigger>
                      <SelectContent>
                        {applications.map((application) => (
                          <SelectItem key={application.id} value={application.id}>
                            {application.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  rules={{ required: "选一个应用" }}
                />
              </Field>
            )}
            <Field
              error={errors.environment?.message}
              hint="只列出开放了提测单的环境"
              htmlFor="test-plan-environment"
              label="环境"
            >
              <Controller
                control={control}
                name="environment"
                render={({ field }) => (
                  <Select
                    disabled={environments?.length === 0}
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <SelectTrigger className="w-full" id="test-plan-environment" ref={field.ref}>
                      <SelectValue placeholder="选择环境" />
                    </SelectTrigger>
                    <SelectContent>
                      {environments?.map((environment) => (
                        <SelectItem key={environment.id} value={environment.id}>
                          <EnvironmentName
                            environmentId={environment.id}
                            fallback={environment.name}
                          />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                rules={{ required: "选一个环境" }}
              />
            </Field>
            {environments?.length === 0 ? (
              <Alert variant="warning">
                还没有开放提测单的环境，先到
                <Link className="mx-1 underline underline-offset-4" to="/environments">
                  环境设置
                </Link>
                里打开。
              </Alert>
            ) : null}
            <Controller
              control={control}
              name="ttlDays"
              render={({ field }) => (
                <TestPlanTtlField onChange={field.onChange} value={field.value} />
              )}
            />
            <Field error={errors.link?.message} htmlFor="test-plan-link" label="需求链接（选填）">
              <Input
                aria-invalid={Boolean(errors.link)}
                id="test-plan-link"
                inputMode="url"
                placeholder="https://"
                {...register("link", { validate: validateTestPlanLink })}
              />
            </Field>
          </FormDialogBody>
          <FormDialogFooter
            message={errors.root ? <Alert variant="danger">{errors.root.message}</Alert> : null}
          >
            <FormDialogCancel disabled={isSubmitting} />
            <Button loading={isSubmitting} type="submit">
              创建
            </Button>
          </FormDialogFooter>
        </form>
      </FormDialog>
      <TestPlanConflictDialog
        conflicts={conflicts}
        isPending={isSubmitting}
        moduleNames={Object.fromEntries(
          source?.items.map((item) => [item.moduleId, item.moduleName]) ?? [],
        )}
        onCancel={() => setConflicts(null)}
        onConfirm={() => {
          setConflicts(null);
          void submit(true)();
        }}
      />
    </>
  );
}
