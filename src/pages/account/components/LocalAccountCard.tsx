import { useState } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/use-auth-store";
import { showToast } from "@/store/use-toast-store";
import { validatePassword, validateUsername } from "@/utils/local-account";

import { updateLocalAccount } from "../api";
import type { AccountFormState } from "../types";

/** 改本地账号的用户名和密码，要用现在的密码确认。 */
export function LocalAccountCard({ username }: { username: string }) {
  const setSession = useAuthStore((state) => state.setSession);
  const [submitError, setSubmitError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<AccountFormState>({
    defaultValues: { currentPassword: "", newPassword: "", newPasswordConfirm: "", username },
  });

  const onSubmit = async (form: AccountFormState) => {
    setSubmitError("");
    try {
      const session = await updateLocalAccount({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword || undefined,
        username: form.username.trim().toLowerCase(),
      });
      setSession(session);
      reset({
        currentPassword: "",
        newPassword: "",
        newPasswordConfirm: "",
        username: session.identity.username ?? form.username,
      });
      showToast("已保存，其他设备已退出登录");
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
    }
  };

  return (
    <SectionCard title="用户名和密码">
      <form className="space-y-5 pt-2" noValidate onSubmit={handleSubmit(onSubmit)}>
        <Field error={errors.username?.message} htmlFor="account-username" label="用户名">
          <Input
            aria-invalid={errors.username ? true : undefined}
            autoCapitalize="none"
            autoComplete="username"
            id="account-username"
            {...register("username", {
              validate: (value, form) =>
                value.trim().toLowerCase() === username && !form.newPassword
                  ? "用户名和密码都没有变化"
                  : validateUsername(value),
            })}
          />
        </Field>
        <Field
          error={errors.newPassword?.message}
          hint="不改密码就留空"
          htmlFor="account-new-password"
          label="新密码（选填）"
        >
          <Input
            aria-invalid={errors.newPassword ? true : undefined}
            autoComplete="new-password"
            id="account-new-password"
            type="password"
            {...register("newPassword", {
              validate: (value) => !value || validatePassword(value),
            })}
          />
        </Field>
        <Field
          error={errors.newPasswordConfirm?.message}
          htmlFor="account-new-password-confirm"
          label="再输一次新密码"
        >
          <Input
            aria-invalid={errors.newPasswordConfirm ? true : undefined}
            autoComplete="new-password"
            id="account-new-password-confirm"
            type="password"
            {...register("newPasswordConfirm", {
              validate: (value, form) => value === form.newPassword || "两次输入的密码不一样",
            })}
          />
        </Field>
        <Field
          error={errors.currentPassword?.message}
          hint="确认是你本人。保存后，其他设备会退出登录。"
          htmlFor="account-current-password"
          label="现在的密码"
        >
          <Input
            aria-invalid={errors.currentPassword ? true : undefined}
            autoComplete="current-password"
            id="account-current-password"
            type="password"
            {...register("currentPassword", { required: "请填写现在的密码" })}
          />
        </Field>
        {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        <Button className="max-sm:w-full" loading={isSubmitting} type="submit">
          保存
        </Button>
      </form>
    </SectionCard>
  );
}
