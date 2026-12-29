import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FormSectionField } from "@/components/common/FormSectionHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { fetchSetupRequired, setupFirstTenant, setupStatusQueryKey } from "./api";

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
 * 平台首次初始化：用服务启动日志里的令牌原子创建第一个租户和本地 SuperAdmin。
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
  const [formError, setFormError] = useState("");
  const {
    formState: { isSubmitting },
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
    const input = {
      adminEmail: form.adminEmail.trim(),
      adminName: form.adminName.trim(),
      adminPassword: form.adminPassword,
      adminUsername: form.adminUsername.trim().toLowerCase(),
      id: form.id.trim(),
      name: form.name.trim(),
      token: form.token.trim(),
    };
    if (!input.token || !input.id || !input.name || !input.adminUsername || !input.adminName) {
      setFormError("请填写全部字段");
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(input.adminUsername)) {
      setFormError("管理员用户名需为 3～64 位小写字母、数字、点、下划线或中划线");
      return;
    }
    if (
      Array.from(input.adminPassword).length < 12 ||
      Array.from(input.adminPassword).length > 128
    ) {
      setFormError("管理员密码需为 12～128 个字符");
      return;
    }
    if (input.adminPassword !== form.adminPasswordConfirm) {
      setFormError("两次输入的密码不一致");
      return;
    }
    setFormError("");
    try {
      await setupFirstTenant(input);
      setDone(true);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "初始化失败，请稍后重试");
    }
  };

  // 整页跳转，让登录页重新读取租户列表。
  const goLogin = () => window.location.assign("/login");

  return (
    <main className="flex min-h-screen bg-shell p-2 text-foreground">
      <div className="flex flex-1 items-center justify-center rounded-2xl bg-background px-6 py-10 shadow-edge">
        <div className="w-full max-w-lg rounded-2xl bg-card p-8 shadow-raise">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground text-xs">
              RN
            </span>
            <span className="font-semibold text-sm">RN Bundle 平台</span>
          </div>

          {error ? (
            <div className="mt-6 space-y-3">
              <Alert variant="danger">读取初始化状态失败：{error.message}</Alert>
              <Button variant="outline" type="button" onClick={() => void refetch()}>
                重试
              </Button>
            </div>
          ) : setupRequired === undefined ? (
            <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />
          ) : done || !setupRequired ? (
            <div className="mt-6">
              <span className="flex size-9 items-center justify-center rounded-xl bg-success/12 text-success">
                <CheckCircle2 className="size-4.5" />
              </span>
              <h1 className="m-0 mt-5 font-semibold text-xl tracking-tight">
                {done ? "初始化完成" : "平台已经初始化"}
              </h1>
              <p className="m-0 mt-2 text-muted-foreground text-sm leading-relaxed">
                {done
                  ? "现在可以使用刚创建的本地管理员账号登录。飞书可在租户设置里按需配置。"
                  : "平台已经有租户和管理员，初始化入口已关闭。"}
              </p>
              <Button
                className="mt-6 h-11 w-full justify-between rounded-xl px-4"
                type="button"
                onClick={goLogin}
              >
                前往登录
                <ArrowRight />
              </Button>
            </div>
          ) : (
            <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)}>
              <div>
                <h1 className="m-0 font-semibold text-xl tracking-tight">初始化平台</h1>
                <p className="m-0 mt-2 text-muted-foreground text-sm leading-relaxed">
                  创建第一个租户和本地管理员。管理员会立即获得 SuperAdmin 权限，不需要飞书应用。
                </p>
              </div>
              {formError ? <Alert variant="danger">{formError}</Alert> : null}

              <FormSectionField label="初始化令牌" required>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder="服务启动日志里 setupToken 的值"
                  {...register("token")}
                />
              </FormSectionField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormSectionField label="租户 ID" required>
                  <Input placeholder="例如：xiaomi" {...register("id")} />
                </FormSectionField>
                <FormSectionField label="租户名称" required>
                  <Input placeholder="例如：小米" {...register("name")} />
                </FormSectionField>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormSectionField label="管理员用户名" required>
                  <Input
                    autoCapitalize="none"
                    autoComplete="username"
                    placeholder="admin"
                    {...register("adminUsername")}
                  />
                </FormSectionField>
                <FormSectionField label="管理员名称" required>
                  <Input placeholder="平台管理员" {...register("adminName")} />
                </FormSectionField>
              </div>
              <FormSectionField label="管理员邮箱">
                <Input
                  autoComplete="email"
                  placeholder="admin@example.com（可选）"
                  type="email"
                  {...register("adminEmail")}
                />
              </FormSectionField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormSectionField label="管理员密码" required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="至少 12 个字符"
                    {...register("adminPassword")}
                  />
                </FormSectionField>
                <FormSectionField label="确认密码" required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="再次输入密码"
                    {...register("adminPasswordConfirm")}
                  />
                </FormSectionField>
              </div>
              <div className="rounded-xl bg-muted px-4 py-3 text-muted-foreground text-xs leading-relaxed">
                密码使用 Argon2id 哈希保存。初始化完成后，飞书登录可以在「平台 →
                租户」中作为可选身份源配置。
              </div>

              <Button
                className="h-11 w-full justify-between rounded-xl px-4"
                loading={isSubmitting}
                type="submit"
              >
                完成初始化
                <ArrowRight />
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
