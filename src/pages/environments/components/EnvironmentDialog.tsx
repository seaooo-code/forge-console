import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";

import { fetchAllStorageConfigurationsSnapshot } from "@/api/storage-configurations";
import { CheckField } from "@/components/common/CheckField";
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
import { updateModeOptions } from "@/constants";
import { usePermission } from "@/hooks/use-permission";
import { fetchTestPlans, testPlansQueryKey } from "@/pages/test-plans";

import {
  createEnvironment,
  environmentStorageOptionsQueryKey,
  environmentsSnapshotQueryKey,
  updateEnvironment,
} from "../api/environments-snapshot";
import { defaultForm } from "../constants";
import type { EnvironmentFormState, RuntimeEnvironment } from "../types";
import { EnvironmentIconPicker, EnvironmentTonePicker } from "./EnvironmentVisualPicker";

/** 新建或编辑环境。 */
export function EnvironmentDialog({
  environment,
  environments,
  onClose,
  onSaved,
}: {
  environment?: RuntimeEnvironment;
  /** 已有的环境，用来检查标识有没有重复。 */
  environments: RuntimeEnvironment[];
  onClose: () => void;
  onSaved: (environment: RuntimeEnvironment) => void;
}) {
  const queryClient = useQueryClient();
  const canManageStorage = usePermission().can("storage:manage");
  const [submitError, setSubmitError] = useState("");
  const storageQuery = useQuery({
    queryFn: fetchAllStorageConfigurationsSnapshot,
    queryKey: environmentStorageOptionsQueryKey,
  });
  const storages = storageQuery.data?.configurations;
  const planFilters = {
    applicationId: "",
    environment: environment?.id ?? "",
    status: "open" as const,
  };
  // 只用来提醒关掉提测单的影响，读不到时不提醒。
  const { data: openPlans } = useQuery({
    enabled: Boolean(environment?.allowTestPlans),
    queryFn: () => fetchTestPlans(planFilters),
    queryKey: testPlansQueryKey(planFilters),
    retry: false,
  });
  const openPlanCount = openPlans?.testPlans.length ?? 0;
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<EnvironmentFormState>({
    defaultValues: environment ? { ...environment, code: environment.id } : defaultForm,
  });
  const allowTestPlans = useWatch({ control, name: "allowTestPlans" });

  const submit = async (form: EnvironmentFormState) => {
    setSubmitError("");
    const input = {
      allowTestPlans: form.allowTestPlans,
      code: form.code.trim(),
      defaultUpdateMode: form.defaultUpdateMode,
      description: form.description.trim(),
      icon: form.icon,
      name: form.name.trim(),
      protected: form.protected,
      status: form.status,
      storageConfigurationId: form.storageConfigurationId,
      tone: form.tone,
    };
    try {
      const saved = await (environment
        ? updateEnvironment(environment.id, input)
        : createEnvironment(input));
      await queryClient.invalidateQueries({ queryKey: environmentsSnapshotQueryKey });
      onSaved(saved);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
    }
  };

  return (
    <FormDialog isOpen labelledBy="environment-title" onClose={isSubmitting ? undefined : onClose}>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
        <FormDialogHeader
          title={environment ? `编辑${environment.name}环境` : "新建环境"}
          titleId="environment-title"
        />
        <FormDialogBody className="space-y-5">
          {storages?.length === 0 ? (
            <Alert
              action={
                canManageStorage ? (
                  <Button asChild variant="outline">
                    <Link to="/storage/new">去添加存储</Link>
                  </Button>
                ) : null
              }
              variant="warning"
            >
              {canManageStorage
                ? "还没有存储。环境的包要有地方放，先添加一份存储。"
                : "还没有存储，请找管理员先添加一份。"}
            </Alert>
          ) : null}
          <Field
            error={errors.code?.message}
            hint={environment ? "建好后不能改" : "App 靠它区分环境，建好后不能改"}
            htmlFor="environment-code"
            label="标识"
          >
            <Input
              aria-invalid={errors.code ? true : undefined}
              className="font-mono read-only:text-muted-foreground"
              id="environment-code"
              placeholder="例如：qa"
              readOnly={Boolean(environment)}
              {...register("code", {
                validate: (value) => {
                  const code = value.trim();
                  if (environment) return true;
                  if (!code) return "请填写标识";
                  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(code)) {
                    return "以字母开头，只能用字母、数字、_ 和 -";
                  }
                  return !environments.some((item) => item.id === code) || "这个标识已经用过了";
                },
              })}
            />
          </Field>
          <Field error={errors.name?.message} htmlFor="environment-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="environment-name"
              placeholder="例如：验收"
              {...register("name", { validate: (value) => Boolean(value.trim()) || "请填写名称" })}
            />
          </Field>
          <Field htmlFor="environment-description" label="说明（选填）">
            <Input
              id="environment-description"
              placeholder="谁在用、做什么"
              {...register("description")}
            />
          </Field>
          <Field label="图标">
            <Controller
              control={control}
              name="icon"
              render={({ field }) => (
                <EnvironmentIconPicker onChange={field.onChange} value={field.value} />
              )}
            />
          </Field>
          <Field hint="每个环境用不同的颜色，发布时不容易看错" label="颜色">
            <Controller
              control={control}
              name="tone"
              render={({ field }) => (
                <EnvironmentTonePicker onChange={field.onChange} value={field.value} />
              )}
            />
          </Field>
          <Field
            error={errors.storageConfigurationId?.message ?? storageQuery.error?.message}
            hint="这个环境的包放在哪里"
            htmlFor="environment-storage"
            label="存储"
          >
            <Controller
              control={control}
              name="storageConfigurationId"
              render={({ field }) => (
                <Select
                  disabled={!storages?.length}
                  onValueChange={field.onChange}
                  value={field.value}
                >
                  <SelectTrigger
                    aria-invalid={errors.storageConfigurationId ? true : undefined}
                    className="w-full"
                    id="environment-storage"
                    ref={field.ref}
                  >
                    <SelectValue placeholder={storageQuery.isLoading ? "正在读取" : "选择存储"} />
                  </SelectTrigger>
                  <SelectContent>
                    {storages?.map((storage) => (
                      <SelectItem key={storage.id} value={storage.id}>
                        {storage.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              rules={{ required: "请选择存储" }}
            />
          </Field>
          <Field
            hint="这里是默认值，每次发布时可以改。提测单和回退总是立即生效。"
            htmlFor="environment-update-mode"
            label="发布后什么时候生效"
          >
            <Controller
              control={control}
              name="defaultUpdateMode"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger className="w-full" id="environment-update-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {updateModeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <div className="space-y-3">
            <Controller
              control={control}
              name="protected"
              render={({ field }) => (
                <CheckField
                  checked={field.value}
                  hint="只有负责人、发布、发布管理员可以在这里发布、停用和回退"
                  id="environment-protected"
                  label="发布受保护"
                  onChange={field.onChange}
                />
              )}
            />
            <Controller
              control={control}
              name="allowTestPlans"
              render={({ field }) => (
                <CheckField
                  checked={field.value}
                  hint="开放后，测试账号可以在这个环境先拿到指定的构建"
                  id="environment-allow-test-plans"
                  label="开放提测单"
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </FormDialogBody>
        <FormDialogFooter
          message={
            submitError ? (
              <Alert variant="danger">{submitError}</Alert>
            ) : openPlanCount && !allowTestPlans ? (
              <Alert variant="warning">
                {`有 ${openPlanCount} 张进行中的提测单，关掉后名单里的人会马上换回正常版本。`}
              </Alert>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {environment ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
