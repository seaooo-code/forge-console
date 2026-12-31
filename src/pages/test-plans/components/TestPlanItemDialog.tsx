import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";

import { buildsAllQueryKey, fetchAllBuildsSnapshot } from "@/api/builds";
import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/api/modules";
import { BranchPicker } from "@/components/common/BranchPicker";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { relativeTime } from "@/utils";

import type { TestPlanItemRecord, TestPlanRef } from "../api";
import { testPlanItemModeLabels } from "../constants";
import type { TestPlanItemFormState } from "../types";

type TestPlanItemDialogProps = {
  applicationId: string;
  environment: string;
  error: string;
  /** 分支被占用时，占用它的提测单；给出跳转入口。 */
  errorPlan: TestPlanRef | null;
  isPending: boolean;
  /** 修改已有模块时传入；新增时为空。 */
  item: TestPlanItemRecord | null;
  onClose: () => void;
  onSubmit: (form: TestPlanItemFormState) => void;
  usedModuleIds: string[];
};

/** 添加或修改要测的模块：绑定一个分支，默认跟随该分支的最新成功构建，也可以固定某一次构建。 */
export function TestPlanItemDialog({
  applicationId,
  environment,
  error,
  errorPlan,
  isPending,
  item,
  onClose,
  onSubmit,
  usedModuleIds,
}: TestPlanItemDialogProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    setValue,
  } = useForm<TestPlanItemFormState>({
    defaultValues: {
      branch: item?.branch ?? "",
      buildRecordId: item?.mode === "pinned" ? item.buildRecordId : "",
      mode: item?.mode ?? "follow",
      moduleId: item?.moduleId ?? "",
    },
  });
  const [moduleId, branch, mode] = useWatch({ control, name: ["moduleId", "branch", "mode"] });

  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchAllModulesSnapshot({ applicationId }),
    queryKey: modulesAllQueryKey({ applicationId }),
  });
  const modules = useMemo(
    () =>
      moduleSnapshot?.modules.filter(
        (module) => module.id === item?.moduleId || !usedModuleIds.includes(module.id),
      ),
    [item?.moduleId, moduleSnapshot, usedModuleIds],
  );
  const selectedModule = modules?.find((module) => module.id === moduleId);

  const buildFilters = { environment, moduleId, status: "succeeded" as const };
  const { data: buildSnapshot, isFetching: isFetchingBuilds } = useQuery({
    queryFn: moduleId ? () => fetchAllBuildsSnapshot(buildFilters) : skipToken,
    queryKey: buildsAllQueryKey(buildFilters),
  });
  const branchBuilds = useMemo(
    () =>
      (buildSnapshot?.builds ?? [])
        .filter((build) => build.branch === branch.trim())
        .sort((a, b) => b.number - a.number),
    [branch, buildSnapshot],
  );
  const hasNoBuild = Boolean(branch.trim()) && !isFetchingBuilds && branchBuilds.length === 0;

  return (
    <FormDialog isOpen labelledBy="test-plan-item-title" onClose={isPending ? undefined : onClose}>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
        <FormDialogHeader
          title={item ? `修改 ${item.moduleName}` : "添加要测的模块"}
          titleId="test-plan-item-title"
        />
        <FormDialogBody className="space-y-5">
          {item ? null : modules?.length === 0 ? (
            <Alert variant="info">这个应用的模块都已经加进来了。</Alert>
          ) : (
            <Field error={errors.moduleId?.message} htmlFor="test-plan-item-module" label="模块">
              <Controller
                control={control}
                name="moduleId"
                render={({ field }) => (
                  <Select
                    onValueChange={(value) => {
                      field.onChange(value);
                      setValue("branch", "");
                      setValue("buildRecordId", "");
                    }}
                    value={field.value}
                  >
                    <SelectTrigger className="w-full" id="test-plan-item-module" ref={field.ref}>
                      <SelectValue placeholder="选择模块" />
                    </SelectTrigger>
                    <SelectContent>
                      {modules?.map((module) => (
                        <SelectItem key={module.id} value={module.id}>
                          {module.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                rules={{ required: "选一个模块" }}
              />
            </Field>
          )}
          <Field error={errors.branch?.message} htmlFor="test-plan-item-branch" label="分支">
            <Controller
              control={control}
              name="branch"
              render={({ field }) => (
                <BranchPicker
                  defaultBranch={selectedModule?.defaultBranch}
                  id="test-plan-item-branch"
                  invalid={Boolean(errors.branch)}
                  moduleId={moduleId}
                  onBlur={field.onBlur}
                  onChange={(value) => {
                    field.onChange(value);
                    setValue("buildRecordId", "");
                  }}
                  value={field.value}
                />
              )}
              rules={{ validate: (value) => (value.trim() ? true : "选一个分支") }}
            />
          </Field>
          <Field
            hint={
              mode === "pinned"
                ? "以后有新构建也不会变，适合回归测试。"
                : hasNoBuild
                  ? "这个分支还没有成功的构建。保存后可以在提测单里直接构建，成功后自动用上。"
                  : "这个分支有新的成功构建时，名单里的人自动换过去。"
            }
            label="用哪个构建"
          >
            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <Tabs onValueChange={field.onChange} value={field.value}>
                  <TabsList aria-label="用哪个构建" className="w-full">
                    <TabsTrigger value="follow">{testPlanItemModeLabels.follow}</TabsTrigger>
                    <TabsTrigger value="pinned">{testPlanItemModeLabels.pinned}</TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            />
          </Field>
          {mode === "pinned" ? (
            <Field
              error={errors.buildRecordId?.message}
              htmlFor="test-plan-item-build"
              label="固定的构建"
            >
              <Controller
                control={control}
                name="buildRecordId"
                render={({ field }) => (
                  <Select
                    disabled={branchBuilds.length === 0}
                    onValueChange={(value) => value && field.onChange(value)}
                    value={field.value}
                  >
                    <SelectTrigger className="w-full" id="test-plan-item-build" ref={field.ref}>
                      <SelectValue
                        placeholder={
                          !branch.trim()
                            ? "先选分支"
                            : isFetchingBuilds
                              ? "正在加载构建"
                              : hasNoBuild
                                ? "这个分支还没有成功的构建"
                                : "选择构建"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {branchBuilds.map((build) => (
                        <SelectItem key={build.id} value={build.id}>
                          {`${build.number}　${build.commit.title || build.commitSha.slice(0, 7)}，${relativeTime(build.createdAtRaw)}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                rules={{
                  validate: (value, form) =>
                    form.mode !== "pinned" || Boolean(value) || "选一个构建",
                }}
              />
            </Field>
          ) : null}
          {error ? (
            <Alert variant="danger">
              {error}
              {errorPlan ? (
                <Link
                  className="ml-2 underline underline-offset-4"
                  to={`/test-plans/${encodeURIComponent(errorPlan.id)}`}
                >
                  打开「{errorPlan.name}」
                </Link>
              ) : null}
            </Alert>
          ) : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isPending} />
          <Button disabled={!item && modules?.length === 0} loading={isPending} type="submit">
            {item ? "保存" : "添加"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
