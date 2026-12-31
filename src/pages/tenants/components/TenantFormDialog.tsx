import { useQueryClient } from "@tanstack/react-query";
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
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { createTenant, tenantsQueryKey, updateTenant } from "../api";
import { defaultTenantForm } from "../constants";
import type { Tenant, TenantFormState } from "../types";

/** 新建、编辑租户。飞书登录可以不配置；配置后 App ID 不能改。 */
export function TenantFormDialog({
  isCurrent = false,
  onClose,
  onSaved,
  tenant,
}: {
  /** 你正在使用的租户，不能停用。 */
  isCurrent?: boolean;
  onClose: () => void;
  onSaved: (tenant: Tenant) => void;
  tenant?: Tenant;
}) {
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState("");
  const hasFeishu = tenant?.authProviders.includes("feishu") ?? false;
  const {
    control,
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
  } = useForm<TenantFormState>({
    defaultValues: tenant
      ? {
          feishuAppId: tenant.feishuAppId,
          feishuAppSecret: "",
          id: tenant.id,
          isActive: tenant.status === "active",
          name: tenant.name,
          sortOrder: String(tenant.sortOrder),
        }
      : defaultTenantForm,
  });
  const isActive = useWatch({ control, name: "isActive" });

  const submit = async (form: TenantFormState) => {
    setSubmitError("");
    const input = {
      feishuAppId: form.feishuAppId.trim(),
      feishuAppSecret: form.feishuAppSecret.trim(),
      name: form.name.trim(),
      sortOrder: Number(form.sortOrder),
      status: form.isActive ? ("active" as const) : ("disabled" as const),
    };
    try {
      const saved = await (tenant
        ? updateTenant(tenant.id, input)
        : createTenant({ ...input, id: form.id.trim() }));
      await queryClient.invalidateQueries({ queryKey: tenantsQueryKey });
      onSaved(saved);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
    }
  };

  return (
    <FormDialog isOpen labelledBy="tenant-form-title" onClose={isSubmitting ? undefined : onClose}>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
        <FormDialogHeader
          title={tenant ? `编辑 ${tenant.name}` : "新建租户"}
          titleId="tenant-form-title"
        />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.id?.message}
            hint={tenant ? "建好后不能改" : "小写字母开头，建好后不能改"}
            htmlFor="tenant-id"
            label="标识"
          >
            <Input
              aria-invalid={errors.id ? true : undefined}
              className="font-mono read-only:text-muted-foreground"
              id="tenant-id"
              placeholder="例如：partner"
              readOnly={Boolean(tenant)}
              {...register("id", {
                validate: (value) =>
                  Boolean(tenant) ||
                  /^[a-z][a-z0-9-]{1,31}$/.test(value.trim()) ||
                  "以小写字母开头，只能用小写字母、数字和 -，2 到 32 个字符",
              })}
            />
          </Field>
          <Field
            error={errors.name?.message}
            hint="会显示在登录页"
            htmlFor="tenant-name"
            label="名称"
          >
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="tenant-name"
              placeholder="例如：外部合作方"
              {...register("name", { validate: (value) => Boolean(value.trim()) || "请填写名称" })}
            />
          </Field>
          <Field
            error={errors.sortOrder?.message}
            hint="数字小的排在前面"
            htmlFor="tenant-sort-order"
            label="排序"
          >
            <Input
              aria-invalid={errors.sortOrder ? true : undefined}
              id="tenant-sort-order"
              inputMode="numeric"
              {...register("sortOrder", {
                validate: (value) =>
                  (/^\d{1,5}$/.test(value.trim()) && Number(value) <= 10000) ||
                  "填 0 到 10000 的整数",
              })}
            />
          </Field>
          {isCurrent ? null : (
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <CheckField
                  checked={field.value}
                  hint="停用后，这个租户的人会马上退出登录，登录页也不再显示它"
                  id="tenant-active"
                  label="启用"
                  onChange={field.onChange}
                />
              )}
            />
          )}
          <fieldset className="min-w-0 space-y-4 rounded-xl border-0 bg-card p-4">
            <legend className="float-left w-full p-0">
              <span className="block font-semibold text-sm">飞书登录（选填）</span>
              <span className="block text-muted-foreground text-xs">
                填了以后，登录页会多一个飞书登录。飞书应用的重定向 URL
                里要加上这个网站的登录回调地址。
              </span>
            </legend>
            <Field
              className="clear-both pt-1"
              error={errors.feishuAppId?.message}
              hint={
                hasFeishu ? "填好后不能改，因为同一个人在不同飞书应用里的身份不一样" : undefined
              }
              htmlFor="tenant-feishu-app-id"
              label="App ID"
            >
              <Input
                aria-invalid={errors.feishuAppId ? true : undefined}
                autoComplete="off"
                className="font-mono read-only:text-muted-foreground"
                id="tenant-feishu-app-id"
                placeholder="cli_…"
                readOnly={hasFeishu}
                {...register("feishuAppId", {
                  validate: (value) =>
                    value.trim()
                      ? /^cli_[A-Za-z0-9]{8,64}$/.test(value.trim()) ||
                        hasFeishu ||
                        "格式不对，要以 cli_ 开头"
                      : !getValues("feishuAppSecret").trim() || "填了 App Secret，也要填 App ID",
                })}
              />
            </Field>
            <Field
              error={errors.feishuAppSecret?.message}
              hint={hasFeishu ? "不填就不改" : "加密保存，之后不再显示"}
              htmlFor="tenant-feishu-app-secret"
              label="App Secret"
            >
              <Input
                aria-invalid={errors.feishuAppSecret ? true : undefined}
                autoComplete="new-password"
                id="tenant-feishu-app-secret"
                type="password"
                {...register("feishuAppSecret", {
                  validate: (value) =>
                    Boolean(value.trim()) ||
                    hasFeishu ||
                    !getValues("feishuAppId").trim() ||
                    "填了 App ID，也要填 App Secret",
                })}
              />
            </Field>
          </fieldset>
        </FormDialogBody>
        <FormDialogFooter
          message={
            submitError ? (
              <Alert variant="danger">{submitError}</Alert>
            ) : tenant?.status === "active" && !isActive ? (
              <Alert variant="warning">保存后，{tenant.name} 的所有人会马上退出登录。</Alert>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {tenant ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
