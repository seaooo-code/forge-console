import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { validatePassword, validateUsername } from "@/utils/local-account";

import { fetchSetupRequired, setupFirstTenant, setupStatusQueryKey } from "./api";
import { AuthCard } from "./components/AuthCard";

type SetupFormState = {
  adminEmail: string;
  adminName: string;
  adminPassword: string;
  adminPasswordConfirm: string;
  adminUsername: string;
  id: string;
  name: string;
  token: string;
};

/**
 * 平台首次初始化：用服务启动日志里的令牌创建第一个租户和本地管理员。
 */
export function SetupPage() {
  const {
    data: setupRequired,
    error,
    refetch,
  } = useQuery({
    queryFn: fetchSetupRequired,
    queryKey: setupStatusQueryKey,
  });
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<SetupFormState>({
    defaultValues: {
      adminEmail: "",
      adminName: "",
      adminPassword: "",
      adminPasswordConfirm: "",
      adminUsername: "admin",
      id: "default",
      name: "默认租户",
      token: "",
    },
  });

  const onSubmit = async (form: SetupFormState) => {
    setSubmitError("");
    try {
      await setupFirstTenant({
        adminEmail: form.adminEmail.trim(),
        adminName: form.adminName.trim(),
        adminPassword: form.adminPassword,
        adminUsername: form.adminUsername.trim().toLowerCase(),
        id: form.id.trim(),
        name: form.name.trim(),
        token: form.token.trim(),
      });
      setDone(true);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有初始化成功，请重试");
    }
  };

  if (error) {
    return (
      <AuthCard title="初始化平台">
        <Alert
          action={
            <Button onClick={() => void refetch()} type="button" variant="outline">
              重试
            </Button>
          }
          variant="danger"
        >
          没有读到初始化状态：{error.message}
        </Alert>
      </AuthCard>
    );
  }
  if (setupRequired === undefined) {
    return (
      <AuthCard title="初始化平台">
        <div className="h-64 animate-pulse rounded-xl bg-card" />
      </AuthCard>
    );
  }
  if (done || !setupRequired) {
    return (
      <AuthCard
        description={
          done ? "现在可以用刚才的管理员账号登录。" : "已经有租户和管理员，不能再初始化。"
        }
        title={done ? "初始化完成" : "已经初始化过"}
      >
        {/* 整页跳转，让登录页重新读取租户列表。 */}
        <Button asChild className="w-full" size="lg">
          <a href="/login">去登录</a>
        </Button>
      </AuthCard>
    );
  }

  const required = (message: string) => (value: string) => Boolean(value.trim()) || message;
  return (
    <AuthCard description="创建第一个租户和管理员，只需要做一次" title="初始化平台">
      <form className="space-y-5" noValidate onSubmit={handleSubmit(onSubmit)}>
        <Field
          error={errors.token?.message}
          hint="在服务的启动日志里找 setupToken"
          htmlFor="setup-token"
          label="初始化令牌"
        >
          <Input
            aria-invalid={errors.token ? true : undefined}
            autoComplete="off"
            id="setup-token"
            type="password"
            {...register("token", { validate: required("请填写初始化令牌") })}
          />
        </Field>

        <h2 className="pt-2 font-semibold text-base">第一个租户</h2>
        <Field
          error={errors.name?.message}
          hint="会显示在登录页"
          htmlFor="setup-tenant-name"
          label="名称"
        >
          <Input
            aria-invalid={errors.name ? true : undefined}
            id="setup-tenant-name"
            {...register("name", { validate: required("请填写租户名称") })}
          />
        </Field>
        <Field
          error={errors.id?.message}
          hint="小写字母开头，建好后不能改"
          htmlFor="setup-tenant-id"
          label="标识"
        >
          <Input
            aria-invalid={errors.id ? true : undefined}
            className="font-mono"
            id="setup-tenant-id"
            {...register("id", {
              validate: (value) =>
                /^[a-z][a-z0-9-]{1,31}$/.test(value.trim()) ||
                "以小写字母开头，只能用小写字母、数字和 -，2 到 32 个字符",
            })}
          />
        </Field>

        <h2 className="pt-2 font-semibold text-base">管理员</h2>
        <Field error={errors.adminName?.message} htmlFor="setup-admin-name" label="姓名">
          <Input
            aria-invalid={errors.adminName ? true : undefined}
            autoComplete="name"
            id="setup-admin-name"
            {...register("adminName", { validate: required("请填写姓名") })}
          />
        </Field>
        <Field htmlFor="setup-admin-email" label="邮箱（选填）">
          <Input
            autoComplete="email"
            id="setup-admin-email"
            type="email"
            {...register("adminEmail")}
          />
        </Field>
        <Field
          error={errors.adminUsername?.message}
          hint="登录时用"
          htmlFor="setup-admin-username"
          label="用户名"
        >
          <Input
            aria-invalid={errors.adminUsername ? true : undefined}
            autoCapitalize="none"
            autoComplete="username"
            id="setup-admin-username"
            {...register("adminUsername", { validate: validateUsername })}
          />
        </Field>
        <Field
          error={errors.adminPassword?.message}
          hint="至少 12 个字符"
          htmlFor="setup-admin-password"
          label="密码"
        >
          <Input
            aria-invalid={errors.adminPassword ? true : undefined}
            autoComplete="new-password"
            id="setup-admin-password"
            type="password"
            {...register("adminPassword", { validate: validatePassword })}
          />
        </Field>
        <Field
          error={errors.adminPasswordConfirm?.message}
          htmlFor="setup-admin-password-confirm"
          label="再输一次密码"
        >
          <Input
            aria-invalid={errors.adminPasswordConfirm ? true : undefined}
            autoComplete="new-password"
            id="setup-admin-password-confirm"
            type="password"
            {...register("adminPasswordConfirm", {
              validate: (value, form) => value === form.adminPassword || "两次输入的密码不一样",
            })}
          />
        </Field>
        {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        <Button className="w-full" loading={isSubmitting} size="lg" type="submit">
          完成初始化
        </Button>
      </form>
    </AuthCard>
  );
}
