import { useQueryClient } from "@tanstack/react-query";
import { GitFork } from "lucide-react";
import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { Link } from "react-router";

import { resolveAssignableUser, searchAssignableUsers } from "@/api/feishu-user-search";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { OwnerPicker } from "@/components/common/OwnerPicker";
import { PageEmptyState, PageErrorState } from "@/components/layout";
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
import { applicationsRootQueryKey } from "@/pages/applications";
import { useAuthStore } from "@/store/use-auth-store";

import {
  createModule,
  ModuleAPIError,
  modulesRootQueryKey,
  updateModule,
} from "../api/modules-snapshot";
import { useCommonModule, useModuleFormOptions } from "../hooks";
import type { ModuleFormState, ModuleRecord } from "../types";
import { buildInitialForm, buildModuleInput } from "../utils";
import { BuildVariableDialog } from "./BuildVariableDialog";
import { CodeSourceProviderIcon } from "./CodeSourceProviderIcon";
import { ModuleBuildFields } from "./ModuleBuildFields";
import { ModuleFormVariables } from "./ModuleFormVariables";
import { RepositoryPicker } from "./RepositoryPicker";

type ModuleFormDialogProps = {
  /** 新建时默认选中的应用。 */
  applicationId?: string;
  /** 编辑已有模块时传入。 */
  module?: ModuleRecord;
  onClose: () => void;
  onSaved: (module: ModuleRecord) => void;
};

/** 新建或编辑模块。选项加载完才渲染表单，默认值只取一次。 */
export function ModuleFormDialog({
  applicationId = "",
  module,
  onClose,
  onSaved,
}: ModuleFormDialogProps) {
  const options = useModuleFormOptions();
  const { adapters, applications, connections, environments, error } = options;
  const activeConnections = connections?.filter((item) => item.status === "active") ?? [];

  if (applications && connections && environments && !adapters.isPending) {
    if (module || activeConnections.length) {
      return (
        <ModuleForm
          adapters={adapters.data}
          adaptersError={adapters.error}
          applications={applications}
          connections={connections}
          environments={environments}
          initialForm={buildInitialForm(module, {
            applicationId: applications.some((item) => item.id === applicationId)
              ? applicationId
              : (applications[0]?.id ?? ""),
            // 只有一个可用的代码源时直接选中。
            connectionId: activeConnections.length === 1 ? activeConnections[0].id : "",
          })}
          module={module}
          onClose={onClose}
          onSaved={onSaved}
        />
      );
    }
  }

  return (
    <FormDialog isOpen labelledBy="module-form-title" onClose={onClose}>
      <FormDialogHeader title={module ? "编辑模块" : "新建模块"} titleId="module-form-title" />
      <FormDialogBody className="pb-6">
        {error ? (
          <PageErrorState message={error.message} title="选项加载失败" />
        ) : connections && !activeConnections.length ? (
          <PageEmptyState
            action={
              <Button asChild>
                <Link to="/code-sources">去连接代码源</Link>
              </Button>
            }
            description="模块要从 GitHub 或 GitLab 里选仓库，现在还没有可用的连接。"
            icon={GitFork}
            title="先连接代码源"
          />
        ) : (
          <div className="h-80 animate-pulse rounded-xl bg-card" />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}

type ModuleFormProps = Pick<ModuleFormDialogProps, "module" | "onClose" | "onSaved"> & {
  adapters: ReturnType<typeof useModuleFormOptions>["adapters"]["data"];
  adaptersError: Error | null;
  applications: NonNullable<ReturnType<typeof useModuleFormOptions>["applications"]>;
  connections: NonNullable<ReturnType<typeof useModuleFormOptions>["connections"]>;
  environments: NonNullable<ReturnType<typeof useModuleFormOptions>["environments"]>;
  initialForm: ModuleFormState;
};

function ModuleForm({
  adapters,
  adaptersError,
  applications,
  connections,
  environments,
  initialForm,
  module,
  onClose,
  onSaved,
}: ModuleFormProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.session?.user);
  const form = useForm<ModuleFormState>({
    defaultValues: module
      ? initialForm
      : { ...initialForm, owner: user?.name ?? "", ownerUserId: user?.id ?? "" },
  });
  const {
    control,
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
    setError,
    setValue,
    watch,
  } = form;
  const [submitError, setSubmitError] = useState("");
  const [isAddingVariable, setIsAddingVariable] = useState(false);
  const commonModule = useCommonModule(watch("applicationId"));
  // 应用里还没有通用模块时，第一个登记的模块就是它。
  const isCommon = module ? module.kind === "Common" : commonModule.data === null;
  const connection = connections.find((item) => item.id === watch("connectionId"));

  const submit = async (values: ModuleFormState) => {
    setSubmitError("");
    const input = buildModuleInput(
      values,
      isCommon ? "" : (module?.commonModuleId ?? commonModule.data?.id ?? ""),
      adapters?.find((item) => item.id === values.buildAdapterId),
    );
    try {
      const saved = await (module ? updateModule(module.id, input) : createModule(input));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: modulesRootQueryKey }),
        queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey }),
      ]);
      onSaved(saved);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "没有保存成功，请重试";
      if (cause instanceof ModuleAPIError && cause.payload?.error === "module id already exists") {
        setError("id", { message: "这个 ID 已经用过了，请换一个" }, { shouldFocus: true });
      } else {
        setSubmitError(message);
      }
    }
  };

  return (
    <FormProvider {...form}>
      <FormDialog
        className="max-w-xl"
        describedBy="module-form-description"
        isOpen
        labelledBy="module-form-title"
        onClose={isSubmitting ? undefined : onClose}
      >
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
          <FormDialogHeader
            description={
              module
                ? "改动从下次构建开始生效"
                : isCommon
                  ? "这个应用的第一个模块会作为通用模块，其他模块都会依赖它"
                  : "登记仓库和构建方式，建好就能构建"
            }
            descriptionId="module-form-description"
            title={module ? `编辑 ${module.name}` : "新建模块"}
            titleId="module-form-title"
          />
          <FormDialogBody className="space-y-5">
            {!module && applications.length > 1 ? (
              <Field htmlFor="module-application" label="所属应用">
                <Controller
                  control={control}
                  name="applicationId"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger className="w-full" id="module-application">
                        <SelectValue placeholder="选择应用" />
                      </SelectTrigger>
                      <SelectContent>
                        {applications.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            ) : null}
            <Field error={errors.name?.message} htmlFor="module-name" label="名称">
              <Input
                aria-invalid={errors.name ? true : undefined}
                id="module-name"
                placeholder={isCommon ? "例如：common" : "例如：search"}
                {...register("name", {
                  validate: (value) => Boolean(value.trim()) || "请填写名称",
                })}
              />
            </Field>
            <Field
              error={errors.id?.message}
              hint={module ? "建好后不能改" : "App 靠它找到模块，建好后不能改"}
              htmlFor="module-id"
              label="模块 ID"
            >
              <Input
                aria-invalid={errors.id ? true : undefined}
                className="font-mono read-only:text-muted-foreground"
                id="module-id"
                placeholder="例如：mall-search"
                readOnly={Boolean(module)}
                {...register("id", {
                  validate: (value) =>
                    !value.trim()
                      ? "请填写模块 ID"
                      : /\s/.test(value.trim())
                        ? "模块 ID 不能有空格"
                        : true,
                })}
              />
            </Field>
            <Field
              hint="会显示在线上现状里，帮别人认出它"
              htmlFor="module-description"
              label="描述（选填）"
            >
              <Input
                id="module-description"
                placeholder="例如：搜索和筛选"
                {...register("description")}
              />
            </Field>
            <Field error={errors.owner?.message} htmlFor="module-owner" label="负责人">
              <Controller
                control={control}
                name="owner"
                rules={{
                  validate: () => Boolean(getValues("ownerUserId")) || "从搜索结果里选一个人",
                }}
                render={({ field }) => (
                  <OwnerPicker
                    id="module-owner"
                    inputName={field.name}
                    inputRef={field.ref}
                    invalid={Boolean(errors.owner)}
                    onBlur={field.onBlur}
                    onChange={(value) => {
                      setValue("ownerUserId", "");
                      field.onChange(value);
                    }}
                    onSelect={async (selected) => {
                      // 通讯录里的人先换成当前租户的 Forge 用户，表单只提交用户 id。
                      const resolved = await resolveAssignableUser(selected);
                      setValue("ownerUserId", resolved.id);
                      setValue("owner", resolved.name, {
                        shouldValidate: Boolean(errors.owner),
                      });
                    }}
                    placeholder="搜索姓名或邮箱"
                    searchUsers={searchAssignableUsers}
                    value={field.value}
                  />
                )}
              />
            </Field>
            {!module && commonModule.data ? (
              <p className="text-muted-foreground text-sm">
                会依赖通用模块 {commonModule.data.name}。每个应用只有一个通用模块，不用选。
              </p>
            ) : null}

            <h3 className="pt-3 font-semibold text-base">代码</h3>
            <Field
              error={errors.connectionId?.message}
              hint={connection?.webBaseUrl}
              htmlFor="module-connection"
              label="代码源"
            >
              <Controller
                control={control}
                name="connectionId"
                rules={{ required: "请选择代码源" }}
                render={({ field }) => (
                  <Select
                    onValueChange={(value) => {
                      field.onChange(value);
                      setValue("repository", null);
                    }}
                    value={field.value}
                  >
                    <SelectTrigger
                      aria-invalid={errors.connectionId ? true : undefined}
                      className="w-full"
                      id="module-connection"
                      ref={field.ref}
                    >
                      <SelectValue placeholder="选择代码源" />
                    </SelectTrigger>
                    <SelectContent>
                      {connections.map((item) => (
                        <SelectItem
                          disabled={item.status !== "active"}
                          key={item.id}
                          value={item.id}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <CodeSourceProviderIcon provider={item.provider} />
                            <span className="truncate">
                              {item.name}
                              {item.status === "active" ? "" : "（已停用）"}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field error={errors.repository?.message} htmlFor="module-repository" label="仓库">
              <Controller
                control={control}
                name="repository"
                rules={{ validate: (value) => Boolean(value) || "搜索并选择一个仓库" }}
                render={({ field }) => (
                  <RepositoryPicker
                    connection={connection}
                    id="module-repository"
                    inputRef={field.ref}
                    invalid={Boolean(errors.repository)}
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            </Field>

            <h3 className="pt-3 font-semibold text-base">构建</h3>
            <ModuleBuildFields
              adapters={adapters}
              adaptersError={adaptersError}
              environments={environments}
              isGitLab={connection?.provider === "gitlab"}
              module={module}
            />
            {module ? null : (
              <ModuleFormVariables
                environments={environments}
                onAdd={() => setIsAddingVariable(true)}
              />
            )}
            {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
          </FormDialogBody>
          <FormDialogFooter>
            <FormDialogCancel disabled={isSubmitting} />
            <Button disabled={commonModule.isPending} loading={isSubmitting} type="submit">
              {module ? "保存" : "创建"}
            </Button>
          </FormDialogFooter>
        </form>
      </FormDialog>
      {/* 放在上面的 form 外面，变量弹窗提交时不会触发模块表单。 */}
      {isAddingVariable ? (
        <BuildVariableDialog
          environments={environments}
          existingVariables={getValues("buildVariables")}
          onClose={() => setIsAddingVariable(false)}
          onSubmit={async (variable) => {
            if (variable) {
              setValue("buildVariables", [...getValues("buildVariables"), variable]);
            }
            setIsAddingVariable(false);
          }}
        />
      ) : null}
    </FormProvider>
  );
}
