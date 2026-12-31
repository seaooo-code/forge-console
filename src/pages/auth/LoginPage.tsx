import { useQuery } from "@tanstack/react-query";
import { LogIn } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import {
  beginFeishuAuthorization,
  clearPendingFeishuLogin,
  fetchLoginTenants,
  loginWithLocalAccount,
  readLastLoginTenant,
  readPendingFeishuLogin,
} from "@/api/feishu-auth";
import { Field } from "@/components/common/Field";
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
import { useAuthStore } from "@/store/use-auth-store";

import { fetchSetupRequired, setupStatusQueryKey } from "./api";
import { AuthCard } from "./components/AuthCard";
import { FeishuRedirectNotice } from "./components/FeishuRedirectNotice";

type LoginPageProps = {
  redirectPath: string;
};

export function LoginPage({ redirectPath }: LoginPageProps) {
  return (
    <AuthCard title="登录 Forge">
      <LoginAction redirectPath={redirectPath} />
      <PendingLoginNotice />
    </AuthCard>
  );
}

/** 只有一个租户时直接展示身份源；多个租户时先选租户，默认选中上次使用的租户。 */
function LoginAction({ redirectPath }: { redirectPath: string }) {
  const {
    data: tenants,
    error,
    isPending,
    refetch,
  } = useQuery({
    queryFn: fetchLoginTenants,
    queryKey: ["auth", "login-tenants"],
    staleTime: 60_000,
  });
  const [pickedTenantId, setPickedTenantId] = useState("");
  const lastTenantId = readLastLoginTenant();
  const selectedTenantId =
    [pickedTenantId, lastTenantId].find((id) => tenants?.some((tenant) => tenant.id === id)) ??
    tenants?.[0]?.id ??
    "";
  const selectedTenant = tenants?.find((tenant) => tenant.id === selectedTenantId);
  const localEnabled = selectedTenant?.authProviders.includes("local") ?? false;
  const feishuEnabled = selectedTenant?.authProviders.includes("feishu") ?? false;

  if (error) {
    return (
      <Alert
        action={
          <Button onClick={() => void refetch()} type="button" variant="outline">
            重试
          </Button>
        }
        variant="danger"
      >
        登录方式加载失败：{error.message}
      </Alert>
    );
  }
  if (isPending) {
    return <div className="h-52 animate-pulse rounded-xl bg-card" />;
  }
  if (!tenants.length) {
    return <NoTenantNotice />;
  }

  return (
    <div className="space-y-5">
      {tenants.length > 1 ? (
        <Field htmlFor="login-tenant" label="租户">
          <Select onValueChange={setPickedTenantId} value={selectedTenantId}>
            <SelectTrigger className="w-full" id="login-tenant">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {tenants.map((tenant) => (
                <SelectItem key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      {feishuEnabled ? (
        <Button
          className="w-full"
          onClick={() => beginFeishuAuthorization(redirectPath, selectedTenantId)}
          size="lg"
          type="button"
          variant={localEnabled ? "outline" : "default"}
        >
          <LogIn />
          用飞书账号登录
        </Button>
      ) : null}
      {localEnabled && feishuEnabled ? (
        <p className="text-center text-muted-foreground text-sm">或者用本地账号</p>
      ) : null}
      {localEnabled ? (
        <LocalLoginForm redirectPath={redirectPath} tenantId={selectedTenantId} />
      ) : null}
      {localEnabled || feishuEnabled ? null : (
        <Alert variant="warning">这个租户还没有配置登录方式，请联系管理员。</Alert>
      )}
    </div>
  );
}

type LocalLoginFormState = {
  password: string;
  username: string;
};

function LocalLoginForm({ redirectPath, tenantId }: { redirectPath: string; tenantId: string }) {
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LocalLoginFormState>({ defaultValues: { password: "", username: "" } });

  const onSubmit = async (form: LocalLoginFormState) => {
    setError("");
    try {
      const session = await loginWithLocalAccount({
        password: form.password,
        tenantId,
        username: form.username.trim(),
      });
      setSession(session);
      window.location.assign(redirectPath);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "没有登录成功，请重试");
    }
  };

  return (
    <form className="space-y-5" noValidate onSubmit={handleSubmit(onSubmit)}>
      <Field error={errors.username?.message} htmlFor="login-username" label="用户名">
        <Input
          aria-invalid={errors.username ? true : undefined}
          autoCapitalize="none"
          autoComplete="username"
          id="login-username"
          {...register("username", {
            validate: (value) => Boolean(value.trim()) || "请填写用户名",
          })}
        />
      </Field>
      <Field error={errors.password?.message} htmlFor="login-password" label="密码">
        <Input
          aria-invalid={errors.password ? true : undefined}
          autoComplete="current-password"
          id="login-password"
          type="password"
          {...register("password", { required: "请填写密码" })}
        />
      </Field>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Button className="w-full" loading={isSubmitting} size="lg" type="submit">
        登录
      </Button>
    </form>
  );
}

/** 上一次登录发起后没有回到回调页时，提示可能是当前域名不在飞书的重定向白名单里。 */
function PendingLoginNotice() {
  const [pending, setPending] = useState(readPendingFeishuLogin);

  // 从飞书的错误页点浏览器「后退」回来时，页面可能直接从 bfcache 恢复，不会重新渲染，这里重新读一次标记。
  useEffect(() => {
    const refresh = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setPending(readPendingFeishuLogin());
      }
    };
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, []);

  if (!pending) {
    return null;
  }
  return (
    <FeishuRedirectNotice
      callbackUrl={pending.callbackUrl}
      onDismiss={() => {
        clearPendingFeishuLogin();
        setPending(null);
      }}
    />
  );
}

/** 没有可登录的租户：平台从未初始化时给出初始化入口，否则说明租户都被停用了。 */
function NoTenantNotice() {
  const { data: setupRequired } = useQuery({
    queryFn: fetchSetupRequired,
    queryKey: setupStatusQueryKey,
  });

  if (setupRequired) {
    return (
      <>
        <p className="m-0 text-muted-foreground text-sm">
          这里还没有初始化过，先创建第一个租户和管理员。
        </p>
        <Button asChild className="mt-4 w-full" size="lg">
          <a href="/setup">初始化平台</a>
        </Button>
      </>
    );
  }
  return <Alert variant="warning">没有可以登录的租户，请联系管理员。</Alert>;
}
