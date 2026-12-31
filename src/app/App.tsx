import { lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router";

import { fetchAuthSession } from "@/api/feishu-auth";
import { FeishuCallbackPage, LoginPage, SetupPage } from "@/pages/auth";
import { SettingsPage } from "@/pages/settings";
import { useAuthStore } from "@/store/use-auth-store";
import { useSystemThemeSync } from "@/store/use-system-theme-sync";
import { ConsoleLayout, ConsoleRouteNotFound } from "./layouts/ConsoleLayout";
import { usePendingRequestCount } from "./layouts/hooks";

const AccessTokensPage = lazy(async () => ({
  default: (await import("@/pages/access-tokens")).AccessTokensPage,
}));

const AccountPage = lazy(async () => ({
  default: (await import("@/pages/account")).AccountPage,
}));

const ApplicationCreatePage = lazy(async () => ({
  default: (await import("@/pages/applications")).ApplicationCreatePage,
}));

const ApplicationDetailPage = lazy(async () => ({
  default: (await import("@/pages/applications")).ApplicationDetailPage,
}));

const ApplicationsPage = lazy(async () => ({
  default: (await import("@/pages/applications")).ApplicationsPage,
}));

const BuildAdaptersPage = lazy(async () => ({
  default: (await import("@/pages/build-adapters")).BuildAdaptersPage,
}));

const BuildAdapterEditPage = lazy(async () => ({
  default: (await import("@/pages/build-adapters")).BuildAdapterEditPage,
}));

const BuildsPage = lazy(async () => ({
  default: (await import("@/pages/builds")).BuildsPage,
}));

const CodeSourcesPage = lazy(async () => ({
  default: (await import("@/pages/code-sources")).CodeSourcesPage,
}));

const OverviewPage = lazy(async () => ({
  default: (await import("@/pages/overview")).OverviewPage,
}));

const ReleaseRecordsPage = lazy(async () => ({
  default: (await import("@/pages/release-records")).ReleaseRecordsPage,
}));

const EnvironmentsPage = lazy(async () => ({
  default: (await import("@/pages/environments")).EnvironmentsPage,
}));

const AuditLogsPage = lazy(async () => ({
  default: (await import("@/pages/audit-logs")).AuditLogsPage,
}));

const RolesPage = lazy(async () => ({
  default: (await import("@/pages/roles")).RolesPage,
}));

const AccessRequestsPage = lazy(async () => ({
  default: (await import("@/pages/access-requests")).AccessRequestsPage,
}));

const TenantsPage = lazy(async () => ({
  default: (await import("@/pages/tenants")).TenantsPage,
}));

const ModulesPage = lazy(async () => ({
  default: (await import("@/pages/modules")).ModulesPage,
}));

const ModuleCreatePage = lazy(async () => ({
  default: (await import("@/pages/modules")).ModuleCreatePage,
}));

const ModuleDetailPage = lazy(async () => ({
  default: (await import("@/pages/modules")).ModuleDetailPage,
}));

const StoragePage = lazy(async () => ({
  default: (await import("@/pages/storage")).StoragePage,
}));

const TestPlansPage = lazy(async () => ({
  default: (await import("@/pages/test-plans")).TestPlansPage,
}));

const TestPlanDetailPage = lazy(async () => ({
  default: (await import("@/pages/test-plans")).TestPlanDetailPage,
}));

const loginPath = "/login";
const feishuCallbackPath = "/login/feishu/callback";
const setupPath = "/setup";

export function App() {
  const location = useLocation();
  useSystemThemeSync();
  const isSessionLoading = useAuthStore((state) => state.isSessionLoading);
  const session = useAuthStore((state) => state.session);
  const clearSession = useAuthStore((state) => state.clearSession);
  const setSession = useAuthStore((state) => state.setSession);
  const setSessionLoading = useAuthStore((state) => state.setSessionLoading);
  const routePath = location.pathname;

  useEffect(() => {
    if (routePath === feishuCallbackPath || routePath === setupPath || session) {
      return;
    }

    let mounted = true;
    setSessionLoading(true);

    fetchAuthSession()
      .then((currentSession) => {
        if (!mounted) {
          return;
        }

        if (currentSession) {
          setSession(currentSession);
          return;
        }
        clearSession();
      })
      .catch(() => {
        if (!mounted) {
          return;
        }
        clearSession();
      });

    return () => {
      mounted = false;
    };
  }, [clearSession, routePath, session, setSession, setSessionLoading]);

  if (routePath === feishuCallbackPath) {
    return <FeishuCallbackPage />;
  }

  // 首次初始化页不需要登录，后端只在还没有任何租户时允许提交。
  if (routePath === setupPath) {
    return <SetupPage />;
  }

  if (isSessionLoading) {
    return <SessionLoadingPage />;
  }

  if (!session) {
    return <LoginPage redirectPath={isAuthRoute(routePath) ? "/" : routePath} />;
  }

  if (isAuthRoute(routePath)) {
    return <Navigate to="/" replace />;
  }

  return <ConsoleRoutes />;
}

function isAuthRoute(path: string) {
  return path === loginPath || path === feishuCallbackPath;
}

function SessionLoadingPage() {
  return (
    <main className="flex min-h-dvh p-3 text-foreground">
      <div className="flex-1 animate-pulse rounded-panel bg-background" />
    </main>
  );
}

function ConsoleRoutes() {
  return (
    <Routes>
      <Route element={<ConsoleLayout />}>
        <Route index element={<OverviewRoute />} />
        <Route path="account" element={<AccountRoute />} />
        <Route path="apps" element={<ApplicationsRoute />} />
        <Route path="apps/new" element={<ApplicationCreateRoute />} />
        <Route path="apps/:applicationSlug/edit" element={<ApplicationEditRoute />} />
        <Route path="apps/:applicationSlug" element={<ApplicationDetailRoute />} />
        <Route path="modules" element={<ModulesRoute />} />
        <Route path="modules/new" element={<ModuleCreateRoute />} />
        <Route path="modules/:moduleId/edit" element={<ModuleEditRoute />} />
        <Route path="modules/:moduleId" element={<ModuleDetailRoute />} />
        <Route path="builds" element={<BuildsRoute />} />
        <Route path="builds/:buildId" element={<BuildsRoute />} />
        <Route path="release-records" element={<ReleaseRecordsRoute />} />
        <Route path="release-records/:releaseId" element={<ReleaseRecordsRoute />} />
        <Route path="test-plans" element={<TestPlansRoute />} />
        <Route path="test-plans/:testPlanId" element={<TestPlanDetailRoute />} />
        <Route path="deployments" element={<Navigate to="/release-records" replace />} />
        <Route path="deployments/:releaseId" element={<DeploymentDetailRedirect />} />
        <Route path="settings" element={<SettingsRoute />} />
        <Route path="code-sources" element={<CodeSourcesPage />} />
        <Route path="build-adapters" element={<BuildAdaptersRoute />} />
        <Route path="build-adapters/new" element={<BuildAdapterCreateRoute />} />
        <Route path="build-adapters/:adapterId" element={<BuildAdapterEditRoute />} />
        <Route path="storage" element={<StorageRoute />} />
        <Route path="storage/new" element={<StorageRoute />} />
        <Route path="storage/:storageId/edit" element={<StorageRoute />} />
        <Route path="environments" element={<EnvironmentsRoute />} />
        <Route path="environments/new" element={<EnvironmentsRoute />} />
        <Route path="environments/:environmentId/edit" element={<EnvironmentsRoute />} />
        <Route path="tenants" element={<TenantsRoute />} />
        <Route path="tenants/new" element={<TenantsRoute />} />
        <Route path="tenants/:tenantId/edit" element={<TenantsRoute />} />
        <Route path="access-tokens" element={<AccessTokensPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="access-requests" element={<AccessRequestsPage />} />
        <Route path="audit-logs" element={<AuditLogsRoute />} />
        <Route path="audit-logs/:logId" element={<AuditLogsRoute />} />
        <Route path="*" element={<ConsoleRouteNotFound />} />
      </Route>
    </Routes>
  );
}

function SettingsRoute() {
  return <SettingsPage pendingRequestCount={usePendingRequestCount()} />;
}

function AccountRoute() {
  const navigate = useNavigate();
  return <AccountPage onBack={() => navigate(-1)} />;
}

function OverviewRoute() {
  const navigate = useNavigate();

  return (
    <OverviewPage
      onCreateApplication={() => navigate("/apps/new")}
      onCreateEnvironment={() => navigate("/environments/new")}
      onCreateModule={() => navigate("/modules/new")}
      onCreateStorage={() => navigate("/storage/new")}
      onOpenBuild={(buildId: string) => navigate(`/builds/${encodeURIComponent(buildId)}`)}
    />
  );
}

function ApplicationsRoute() {
  const navigate = useNavigate();

  return (
    <ApplicationsPage
      onConfigureApplication={(applicationSlug: string) =>
        navigate(`/apps/${encodeURIComponent(applicationSlug)}/edit`)
      }
      onCreateApplication={() => navigate("/apps/new")}
      onOpenApplication={(applicationSlug: string) =>
        navigate(`/apps/${encodeURIComponent(applicationSlug)}`)
      }
    />
  );
}

function ApplicationCreateRoute() {
  const navigate = useNavigate();

  return (
    <ApplicationCreatePage
      onBack={() => navigate("/apps")}
      onCreateEnvironment={() => navigate("/environments/new")}
      onSaved={(applicationSlug: string) =>
        navigate(`/apps/${encodeURIComponent(applicationSlug)}`)
      }
    />
  );
}

function ApplicationEditRoute() {
  const navigate = useNavigate();
  const { applicationSlug } = useParams<{ applicationSlug: string }>();

  if (!applicationSlug) {
    return <Navigate to="/apps" replace />;
  }

  return (
    <ApplicationCreatePage
      applicationSlug={applicationSlug}
      mode="edit"
      onBack={() => navigate(`/apps/${encodeURIComponent(applicationSlug)}`)}
      onSaved={(savedApplicationSlug: string) =>
        navigate(`/apps/${encodeURIComponent(savedApplicationSlug)}`)
      }
    />
  );
}

function ApplicationDetailRoute() {
  const navigate = useNavigate();
  const { applicationSlug } = useParams<{ applicationSlug: string }>();

  if (!applicationSlug) {
    return <Navigate to="/apps" replace />;
  }

  return (
    <ApplicationDetailPage
      applicationSlug={applicationSlug}
      onBack={() => navigate("/apps")}
      onEditApplication={(slug: string) => navigate(`/apps/${encodeURIComponent(slug)}/edit`)}
      onOpenApplicationBuilds={(applicationId: string) =>
        navigate(`/builds?applicationId=${encodeURIComponent(applicationId)}`)
      }
      onOpenApplicationModules={(applicationId: string) =>
        navigate(`/modules?applicationId=${encodeURIComponent(applicationId)}`)
      }
      onOpenApplicationReleases={(applicationId: string) =>
        navigate(`/release-records?applicationId=${encodeURIComponent(applicationId)}`)
      }
    />
  );
}

function BuildAdaptersRoute() {
  const navigate = useNavigate();

  return (
    <BuildAdaptersPage
      onCreateBuildAdapter={() => navigate("/build-adapters/new")}
      onOpenBuildAdapter={(adapterId: string) =>
        navigate(`/build-adapters/${encodeURIComponent(adapterId)}`)
      }
    />
  );
}

function BuildAdapterCreateRoute() {
  const navigate = useNavigate();

  return (
    <BuildAdapterEditPage
      onBack={() => navigate("/build-adapters")}
      onCreated={(adapterId: string) =>
        navigate(`/build-adapters/${encodeURIComponent(adapterId)}`, { replace: true })
      }
    />
  );
}

function BuildAdapterEditRoute() {
  const navigate = useNavigate();
  const { adapterId } = useParams<{ adapterId: string }>();

  if (!adapterId) {
    return <Navigate to="/build-adapters" replace />;
  }

  return (
    <BuildAdapterEditPage
      key={adapterId}
      adapterId={adapterId}
      onBack={() => navigate("/build-adapters")}
    />
  );
}

function ModulesRoute() {
  const navigate = useNavigate();

  return (
    <ModulesPage
      onCreateModule={() => navigate("/modules/new")}
      onEditModule={(moduleId: string) => navigate(`/modules/${encodeURIComponent(moduleId)}/edit`)}
      onOpenModule={(moduleId: string) => navigate(`/modules/${encodeURIComponent(moduleId)}`)}
    />
  );
}

function ModuleCreateRoute() {
  const navigate = useNavigate();

  return (
    <ModuleCreatePage
      onBack={() => navigate("/modules")}
      onOpenCodeSources={() => navigate("/code-sources")}
      // 新建后直接进入模块详情：webhook 地址和构建入口都在详情页。
      onSaved={(moduleId: string) => navigate(`/modules/${encodeURIComponent(moduleId)}`)}
    />
  );
}

function ModuleEditRoute() {
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId: string }>();

  if (!moduleId) {
    return <Navigate to="/modules" replace />;
  }

  return (
    <ModuleCreatePage
      mode="edit"
      moduleId={moduleId}
      onBack={() => navigate("/modules")}
      onSaved={() => navigate("/modules")}
    />
  );
}

function ModuleDetailRoute() {
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId: string }>();

  if (!moduleId) {
    return <Navigate to="/modules" replace />;
  }

  return (
    <ModuleDetailPage
      moduleId={moduleId}
      onBack={() => navigate("/modules")}
      onOpenBuild={(buildId: string) => navigate(`/builds/${encodeURIComponent(buildId)}`)}
      onOpenBuildAdapter={(adapterId: string) =>
        navigate(`/build-adapters/${encodeURIComponent(adapterId)}`)
      }
      onEditModule={(editableModuleId: string) =>
        navigate(`/modules/${encodeURIComponent(editableModuleId)}/edit`)
      }
    />
  );
}

function BuildsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { buildId } = useParams<{ buildId: string }>();

  return (
    <BuildsPage
      selectedBuildId={buildId}
      onSelectBuild={(nextBuildId: string | null) =>
        navigate(
          `${nextBuildId ? `/builds/${encodeURIComponent(nextBuildId)}` : "/builds"}${location.search}`,
        )
      }
      onOpenBuildAdapter={(adapterId: string) =>
        navigate(`/build-adapters/${encodeURIComponent(adapterId)}`)
      }
      onOpenEnvironment={(environmentId: string) =>
        navigate(`/environments/${encodeURIComponent(environmentId)}/edit`)
      }
      onOpenRelease={(releaseId: string) =>
        navigate(`/release-records/${encodeURIComponent(releaseId)}`)
      }
      onOpenStorage={(storageId: string) =>
        navigate(`/storage/${encodeURIComponent(storageId)}/edit`)
      }
    />
  );
}

function TestPlansRoute() {
  const navigate = useNavigate();

  return (
    <TestPlansPage
      onOpenTestPlan={(id: string) => navigate(`/test-plans/${encodeURIComponent(id)}`)}
    />
  );
}

function TestPlanDetailRoute() {
  const navigate = useNavigate();
  const { testPlanId } = useParams<{ testPlanId: string }>();

  if (!testPlanId) {
    return <Navigate to="/test-plans" replace />;
  }
  return (
    <TestPlanDetailPage
      key={testPlanId}
      id={testPlanId}
      onBack={() => navigate("/test-plans")}
      onOpenBuild={(buildId: string) => navigate(`/builds/${encodeURIComponent(buildId)}`)}
      onOpenTestPlan={(id: string) => navigate(`/test-plans/${encodeURIComponent(id)}`)}
    />
  );
}

function ReleaseRecordsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { releaseId } = useParams<{ releaseId: string }>();

  return (
    <ReleaseRecordsPage
      selectedReleaseId={releaseId}
      onSelectRelease={(nextReleaseId: string | null) =>
        navigate(
          `${nextReleaseId ? `/release-records/${encodeURIComponent(nextReleaseId)}` : "/release-records"}${location.search}`,
        )
      }
      onOpenApplication={(applicationSlug: string) =>
        navigate(`/apps/${encodeURIComponent(applicationSlug)}`)
      }
      onOpenBuild={(buildId: string) => navigate(`/builds/${encodeURIComponent(buildId)}`)}
      onOpenEnvironment={(environmentId: string) =>
        navigate(`/environments/${encodeURIComponent(environmentId)}/edit`)
      }
      onOpenModule={(moduleId: string) => navigate(`/modules/${encodeURIComponent(moduleId)}`)}
    />
  );
}

function DeploymentDetailRedirect() {
  const { releaseId } = useParams<{ releaseId: string }>();

  return (
    <Navigate
      to={releaseId ? `/release-records/${encodeURIComponent(releaseId)}` : "/release-records"}
      replace
    />
  );
}

function EnvironmentsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { environmentId } = useParams<{ environmentId: string }>();
  const drawer = environmentId
    ? { environmentId, mode: "edit" as const }
    : location.pathname === "/environments/new"
      ? { mode: "create" as const }
      : undefined;

  return (
    <EnvironmentsPage
      drawer={drawer}
      onCloseDrawer={() => navigate("/environments")}
      onCreateEnvironment={() => navigate("/environments/new")}
      onCreateStorage={() => navigate("/storage/new")}
      onEditEnvironment={(nextEnvironmentId: string) =>
        navigate(`/environments/${encodeURIComponent(nextEnvironmentId)}/edit`)
      }
    />
  );
}

function AuditLogsRoute() {
  const navigate = useNavigate();
  const { logId } = useParams<{ logId: string }>();

  return (
    <AuditLogsPage
      selectedLogId={logId}
      onSelectLog={(nextLogId: string | null) =>
        navigate(nextLogId ? `/audit-logs/${encodeURIComponent(nextLogId)}` : "/audit-logs")
      }
    />
  );
}

function TenantsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { tenantId } = useParams<{ tenantId: string }>();
  const drawer = tenantId
    ? { mode: "edit" as const, tenantId }
    : location.pathname === "/tenants/new"
      ? { mode: "create" as const }
      : undefined;

  return (
    <TenantsPage
      drawer={drawer}
      onCloseDrawer={() => navigate("/tenants")}
      onCreateTenant={() => navigate("/tenants/new")}
      onEditTenant={(nextTenantId: string) =>
        navigate(`/tenants/${encodeURIComponent(nextTenantId)}/edit`)
      }
    />
  );
}

function StorageRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { storageId } = useParams<{ storageId: string }>();
  const drawer = storageId
    ? { mode: "edit" as const, storageId }
    : location.pathname === "/storage/new"
      ? { mode: "create" as const }
      : undefined;

  return (
    <StoragePage
      drawer={drawer}
      onCloseDrawer={() => navigate("/storage")}
      onCreateStorage={() => navigate("/storage/new")}
      onEditStorage={(nextStorageId: string) =>
        navigate(`/storage/${encodeURIComponent(nextStorageId)}/edit`)
      }
    />
  );
}
