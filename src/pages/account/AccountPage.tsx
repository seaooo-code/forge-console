import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { FormActions, FormLayout, PageHeader, SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/use-auth-store";

import { updateLocalAccount } from "./api";
import type { AccountFormState, AccountPageProps } from "./types";

export function AccountPage({ onBack }: AccountPageProps) {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const {
    formState: { isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<AccountFormState>({
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      newPasswordConfirm: "",
      username: session?.identity.username ?? "",
    },
  });

  if (session?.identity.provider !== "local") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          backLabel="返回控制台"
          description="当前会话不是本地账号，登录信息由对应身份源管理。"
          onBack={onBack}
          title="账号设置"
        />
        <Alert variant="info">请前往当前身份源修改账号信息。</Alert>
      </div>
    );
  }

  const onSubmit = async (form: AccountFormState) => {
    const username = form.username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(username)) {
      setSuccessMessage("");
      setFormError("用户名需为 3～64 位小写字母、数字、点、下划线或中划线");
      return;
    }
    if (!form.currentPassword) {
      setSuccessMessage("");
      setFormError("请输入当前密码");
      return;
    }
    if (username === session.identity.username && !form.newPassword) {
      setSuccessMessage("");
      setFormError("没有需要保存的变更");
      return;
    }
    if (form.newPassword) {
      const passwordLength = Array.from(form.newPassword).length;
      if (passwordLength < 12 || passwordLength > 128) {
        setSuccessMessage("");
        setFormError("新密码需为 12～128 个字符");
        return;
      }
      if (form.newPassword !== form.newPasswordConfirm) {
        setSuccessMessage("");
        setFormError("两次输入的新密码不一致");
        return;
      }
    }

    setFormError("");
    setSuccessMessage("");
    try {
      const updatedSession = await updateLocalAccount({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword || undefined,
        username,
      });
      setSession(updatedSession);
      reset({
        currentPassword: "",
        newPassword: "",
        newPasswordConfirm: "",
        username: updatedSession.identity.username ?? username,
      });
      setSuccessMessage("账号信息已更新，其他设备上的登录会话已撤销。");
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "保存账号设置失败，请稍后重试");
    }
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        backLabel="返回控制台"
        description="修改当前本地管理员的登录用户名和密码"
        onBack={onBack}
        title={
          <span className="flex items-center gap-2">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <KeyRound className="size-5" />
            </span>
            <span>账号设置</span>
          </span>
        }
      />

      {formError ? <Alert variant="danger">{formError}</Alert> : null}
      {successMessage ? <Alert variant="success">{successMessage}</Alert> : null}

      <SectionCard
        className="max-w-3xl"
        description="修改任一字段都需要验证当前密码"
        title="登录信息"
      >
        <FormLayout>
          <Field
            className="md:col-span-2"
            hint="用户名在租户内唯一，登录时不区分大小写"
            label="用户名"
            required
          >
            <Input
              autoCapitalize="none"
              autoComplete="username"
              placeholder="admin"
              {...register("username")}
            />
          </Field>
          <Field className="md:col-span-2" hint="用于授权本次修改" label="当前密码" required>
            <Input
              autoComplete="current-password"
              placeholder="输入当前密码"
              type="password"
              {...register("currentPassword")}
            />
          </Field>
          <Field hint="留空表示不修改密码" label="新密码">
            <Input
              autoComplete="new-password"
              placeholder="12～128 个字符"
              type="password"
              {...register("newPassword")}
            />
          </Field>
          <Field label="确认新密码">
            <Input
              autoComplete="new-password"
              placeholder="再次输入新密码"
              type="password"
              {...register("newPasswordConfirm")}
            />
          </Field>
        </FormLayout>
      </SectionCard>

      <FormActions
        className="max-w-3xl"
        hint="保存后当前会话会自动轮换，其他会话会立即失效。"
        primary={
          <Button loading={isSubmitting} type="submit">
            保存账号设置
          </Button>
        }
        secondary={
          <Button disabled={isSubmitting} onClick={onBack} type="button" variant="outline">
            取消
          </Button>
        }
      />
    </form>
  );
}
