import { LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { BranchCommitSummary } from "@/components/common/BranchCommitSummary";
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

import type { BuildCreateFormState, BuildEnvironmentOption, BuildModuleOption } from "../types";

type BuildCreateDialogProps = {
  /** 从某个模块或环境点进来时预先选好的值。 */
  defaults?: { environment?: string; moduleId?: string };
  environmentOptions: BuildEnvironmentOption[];
  isEnvironmentsFetching: boolean;
  isModulesFetching: boolean;
  isOpen: boolean;
  moduleOptions: BuildModuleOption[];
  onClose: () => void;
  onSubmit: (form: BuildCreateFormState) => Promise<void>;
  submitError: string;
};

/** 每次打开都重新挂载表单，不保留上次填写的内容。 */
export function BuildCreateDialog(props: BuildCreateDialogProps) {
  return props.isOpen ? <BuildCreateForm {...props} /> : null;
}

function BuildCreateForm({
  defaults,
  environmentOptions,
  isEnvironmentsFetching,
  isModulesFetching,
  isOpen,
  moduleOptions,
  onClose,
  onSubmit,
  submitError,
}: BuildCreateDialogProps) {
  const firstModule =
    moduleOptions.find((module) => module.value === defaults?.moduleId) ?? moduleOptions[0];
  const firstEnvironment =
    environmentOptions.find((item) => item.value === defaults?.environment) ??
    environmentOptions[0];
  const {
    control,
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    setValue,
    watch,
  } = useForm<BuildCreateFormState>({
    defaultValues: {
      branch: firstModule?.defaultBranch ?? "",
      environment: firstEnvironment?.value ?? "",
      moduleId: firstModule?.value ?? "",
    },
  });
  const hasModuleOptions = moduleOptions.length > 0;
  const hasEnvironmentOptions = environmentOptions.length > 0;
  const selectedModuleId = watch("moduleId");
  const selectedModule = moduleOptions.find((module) => module.value === selectedModuleId);

  // 打开时选项可能还没加载完，加载完再补上默认值。
  useEffect(() => {
    const form = getValues();
    if (!form.moduleId && firstModule) {
      setValue("moduleId", firstModule.value, { shouldValidate: true });
      if (!form.branch) {
        setValue("branch", firstModule.defaultBranch, { shouldValidate: true });
      }
    }
    if (!form.environment && firstEnvironment) {
      setValue("environment", firstEnvironment.value, { shouldValidate: true });
    }
  }, [firstEnvironment, firstModule, getValues, setValue]);

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="build-create-dialog-title"
      describedBy="build-create-dialog-description"
      className="max-w-lg"
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
        <FormDialogHeader
          title="新建构建"
          description="只构建，不会发布。构建成功后再决定发不发。"
          titleId="build-create-dialog-title"
          descriptionId="build-create-dialog-description"
        />

        <FormDialogBody className="space-y-5">
          <Field label="模块" htmlFor="build-create-module">
            <Controller
              control={control}
              name="moduleId"
              rules={{ required: "请选择模块" }}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);
                    const nextModule = moduleOptions.find((module) => module.value === value);
                    setValue("branch", nextModule?.defaultBranch ?? "");
                  }}
                >
                  <SelectTrigger id="build-create-module" className="w-full">
                    <SelectValue placeholder={isModulesFetching ? "模块加载中" : "选择模块"} />
                  </SelectTrigger>
                  <SelectContent>
                    {moduleOptions.map((module) => (
                      <SelectItem key={module.value} value={module.value}>
                        {module.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {selectedModule ? (
              <div className="truncate text-muted-foreground text-xs">
                {selectedModule.applicationName || "-"} · {selectedModule.repositoryFullName || "-"}
              </div>
            ) : null}
            {errors.moduleId ? (
              <div className="text-destructive text-xs">{errors.moduleId.message}</div>
            ) : null}
          </Field>

          <Field label="分支" htmlFor="build-create-branch">
            <Controller
              control={control}
              name="branch"
              rules={{ validate: (value) => (value.trim() ? true : "请输入分支") }}
              render={({ field }) => (
                <div className="space-y-2">
                  <BranchPicker
                    id="build-create-branch"
                    moduleId={selectedModuleId}
                    defaultBranch={selectedModule?.defaultBranch}
                    invalid={Boolean(errors.branch)}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                  />
                  {errors.branch ? (
                    <div className="text-destructive text-xs">{errors.branch.message}</div>
                  ) : null}
                  <BranchCommitSummary branch={field.value} moduleId={selectedModuleId} />
                </div>
              )}
            />
          </Field>

          <Field label="环境" htmlFor="build-create-environment">
            <Controller
              control={control}
              name="environment"
              rules={{ required: "请选择环境" }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="build-create-environment" className="w-full">
                    <SelectValue placeholder={isEnvironmentsFetching ? "环境加载中" : "选择环境"} />
                  </SelectTrigger>
                  <SelectContent>
                    {environmentOptions.map((environment) => (
                      <SelectItem key={environment.value} value={environment.value}>
                        {environment.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.environment ? (
              <div className="text-destructive text-xs">{errors.environment.message}</div>
            ) : null}
          </Field>
        </FormDialogBody>

        <FormDialogFooter
          message={
            submitError ||
            (!isModulesFetching && !hasModuleOptions) ||
            (!isEnvironmentsFetching && !hasEnvironmentOptions) ? (
              <>
                {" "}
                {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
                {!isModulesFetching && !hasModuleOptions ? (
                  <Alert variant="warning">还没有模块，要先登记一个模块。</Alert>
                ) : null}
                {!isEnvironmentsFetching && !hasEnvironmentOptions ? (
                  <Alert variant="warning">还没有环境，要先新建一个环境。</Alert>
                ) : null}
              </>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button
            type="submit"
            disabled={
              isSubmitting ||
              isModulesFetching ||
              isEnvironmentsFetching ||
              !hasModuleOptions ||
              !hasEnvironmentOptions
            }
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                提交中
              </>
            ) : (
              "开始构建"
            )}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
