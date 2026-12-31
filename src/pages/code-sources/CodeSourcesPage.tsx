import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, GitBranch, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/api/modules";
import { CodeSourceProviderIcon } from "@/components/common/CodeSourceProviderIcon";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";
import { formatTime, relativeTime } from "@/utils";

import {
  CodeSourceAPIError,
  codeSourceConnectionsQueryKey,
  codeSourcesSnapshotQueryKey,
  createCodeSourceConnection,
  deleteCodeSourceConnection,
  fetchCodeSourceConnections,
  fetchCodeSourcesSnapshot,
  fetchGitHubAppManifest,
  fetchGitHubInstallURL,
  updateCodeSourceConnection,
  verifyCodeSourceConnection,
} from "./api/code-sources-snapshot";
import { GitLabConnectionDialog } from "./components/GitLabConnectionDialog";
import { providerLabel } from "./constants";
import type { CodeSourceConnection } from "./types";
import {
  buildGitLabCreatePayload,
  buildGitLabUpdatePayload,
  getCredentialExpiryLevel,
} from "./utils";

type OpenDialog = { connection?: CodeSourceConnection; kind: "delete" | "form" | "status" } | null;

export function CodeSourcesPage() {
  const queryClient = useQueryClient();
  const canManage = usePermission().can("code_source:manage");
  const connectionsQuery = useQuery({
    queryFn: fetchCodeSourceConnections,
    queryKey: codeSourceConnectionsQueryKey,
  });
  const { data: sources } = useQuery({
    queryFn: fetchCodeSourcesSnapshot,
    queryKey: codeSourcesSnapshotQueryKey,
  });
  // 只用来数每个代码源有几个模块在用；读不到时不显示。
  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchAllModulesSnapshot(),
    queryKey: modulesAllQueryKey(),
    retry: false,
  });
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const githubApp = sources?.apps.find((app) => app.provider === "github");
  const connections = connectionsQuery.data;
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: codeSourceConnectionsQueryKey }),
      queryClient.invalidateQueries({ queryKey: codeSourcesSnapshotQueryKey }),
    ]);
  const countModules = (connection: CodeSourceConnection) =>
    moduleSnapshot?.modules.filter((module) => module.codeSourceConnectionId === connection.id)
      .length;

  const verify = useMutation({
    mutationFn: (connection: CodeSourceConnection) => verifyCodeSourceConnection(connection.id),
    onSuccess: async (connection) => {
      await refresh();
      showToast(`${connection.name} 连接正常`);
    },
  });
  // 成功后浏览器会离开这个页面，所以只需要处理失败。
  const openGitHub = useMutation({ mutationFn: () => goToGitHub(githubApp?.configurationStatus) });
  const actionError = verify.error ?? openGitHub.error;

  const githubButton = canManage ? (
    <Button
      disabled={!githubApp}
      loading={openGitHub.isPending}
      onClick={() => {
        verify.reset();
        openGitHub.mutate();
      }}
      size="lg"
      type="button"
    >
      <ExternalLink />
      {githubApp?.configurationStatus === "notConfigured"
        ? "创建 GitHub App"
        : githubApp?.connectionCount
          ? "装到其他 GitHub 账号"
          : "安装 GitHub App"}
    </Button>
  ) : null;

  return (
    <>
      <PageFrame
        actions={
          canManage ? (
            <>
              <Button
                onClick={() => setDialog({ kind: "form" })}
                size="lg"
                type="button"
                variant="outline"
              >
                <Plus />
                连接 GitLab
              </Button>
              {githubButton}
            </>
          ) : null
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="Forge 从这里拉取代码"
        title="代码源"
      >
        {actionError ? (
          <Alert className="mb-3" variant="danger">
            {actionError.message}
          </Alert>
        ) : null}
        {connections?.map((connection) => {
          const level = getCredentialExpiryLevel(connection.credentialExpiresAt);
          if (connection.status !== "active" || level === "none") return null;
          return (
            <Alert
              action={
                canManage && connection.provider === "gitlab" ? (
                  <Button
                    onClick={() => setDialog({ connection, kind: "form" })}
                    type="button"
                    variant="outline"
                  >
                    更换令牌
                  </Button>
                ) : null
              }
              className="mb-3"
              key={connection.id}
              variant={level === "expired" ? "danger" : "warning"}
            >
              {level === "expired"
                ? `${connection.name} 的令牌已经到期，用它的模块现在不能构建。`
                : `${connection.name} 的令牌${relativeTime(connection.credentialExpiresAt ?? "")}到期，到期后用它的模块不能构建。`}
            </Alert>
          );
        })}
        <EntityList
          empty={
            <PageEmptyState
              description="先连接 GitHub 或 GitLab，才能登记模块。"
              icon={GitBranch}
              title="还没有代码源"
            />
          }
          errorTitle="代码源加载失败"
          items={connections}
          query={connectionsQuery}
        >
          {(connection) => {
            const isActive = connection.status === "active";
            const moduleCount = countModules(connection);
            return (
              <EntityCard
                actions={
                  canManage ? (
                    <>
                      <Button
                        loading={verify.isPending && verify.variables.id === connection.id}
                        onClick={() => {
                          openGitHub.reset();
                          verify.mutate(connection);
                        }}
                        type="button"
                        variant="outline"
                      >
                        <RefreshCw />
                        测试连接
                      </Button>
                      <Button
                        onClick={() => setDialog({ connection, kind: "status" })}
                        type="button"
                        variant="outline"
                      >
                        {isActive ? "停用" : "启用"}
                      </Button>
                      {connection.provider === "gitlab" ? (
                        <Button
                          aria-label={`编辑 ${connection.name}`}
                          onClick={() => setDialog({ connection, kind: "form" })}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <Pencil />
                        </Button>
                      ) : null}
                      <Button
                        aria-label={`删除 ${connection.name}`}
                        onClick={() => setDialog({ connection, kind: "delete" })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : null
                }
                icon={
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background">
                    <CodeSourceProviderIcon className="size-5" provider={connection.provider} />
                  </span>
                }
                key={connection.id}
                meta={[
                  { label: "地址", value: connection.webBaseUrl },
                  {
                    label: "令牌到期",
                    value: connection.credentialExpiresAt
                      ? formatTime(connection.credentialExpiresAt)
                      : "不会到期",
                  },
                  {
                    label: "上次测试",
                    value: relativeTime(connection.lastVerifiedAt ?? "") || "还没有测试过",
                  },
                  moduleCount !== undefined && {
                    label: "使用它的模块",
                    value: moduleCount ? `${moduleCount} 个` : "没有",
                  },
                ]}
                status={
                  <StatusChip className="bg-background" kind={isActive ? "ok" : "canceled"}>
                    {isActive ? "已启用" : "已停用"}
                  </StatusChip>
                }
                sub={
                  connection.externalAccount
                    ? `${providerLabel[connection.provider]}，账号 ${connection.externalAccount}`
                    : providerLabel[connection.provider]
                }
                title={connection.name}
              />
            );
          }}
        </EntityList>
      </PageFrame>

      {dialog?.kind === "form" ? (
        <GitLabConnectionDialog
          connection={dialog.connection}
          onClose={() => setDialog(null)}
          onSubmit={async (values) => {
            if (dialog.connection) {
              const payload = buildGitLabUpdatePayload(values, dialog.connection);
              if (Object.keys(payload).length) {
                await updateCodeSourceConnection(dialog.connection.id, payload);
              }
            } else {
              await createCodeSourceConnection(buildGitLabCreatePayload(values));
            }
            await refresh();
            setDialog(null);
            showToast(dialog.connection ? "已保存" : `${values.name.trim()} 已连接`);
          }}
        />
      ) : null}
      {dialog?.kind === "status" && dialog.connection ? (
        <ConnectionStatusDialog
          connection={dialog.connection}
          moduleCount={countModules(dialog.connection)}
          onClose={() => setDialog(null)}
          refresh={refresh}
        />
      ) : null}
      {dialog?.kind === "delete" && dialog.connection ? (
        <DeleteDialog
          blockedReason={
            countModules(dialog.connection)
              ? `还有 ${countModules(dialog.connection)} 个模块在用。要先把这些模块换到别的代码源，或者只停用它。`
              : undefined
          }
          description={
            dialog.connection.provider === "github"
              ? "GitHub 上的 App 不会一起卸载，要到 GitHub 设置里自己卸载。"
              : "删除后不能恢复，需要时要重新连接。"
          }
          name={dialog.connection.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const { id = "", name } = dialog.connection ?? {};
            await deleteCodeSourceConnection(id);
            await refresh();
            setDialog(null);
            showToast(`${name} 已删除`);
          }}
        />
      ) : null}
    </>
  );
}

function ConnectionStatusDialog({
  connection,
  moduleCount,
  onClose,
  refresh,
}: {
  connection: CodeSourceConnection;
  moduleCount: number | undefined;
  onClose: () => void;
  refresh: () => Promise<unknown>;
}) {
  const isActive = connection.status === "active";
  return (
    <DeleteDialog
      confirmLabel={isActive ? "停用" : "启用"}
      description={
        isActive
          ? `使用它的${moduleCount ? ` ${moduleCount} 个` : ""}模块会不能构建，线上的版本不受影响。`
          : "使用它的模块可以重新构建。"
      }
      name={connection.name}
      onClose={onClose}
      onConfirm={async () => {
        await updateCodeSourceConnection(connection.id, {
          status: isActive ? "disabled" : "active",
        });
        await refresh();
        onClose();
        showToast(`${connection.name} 已${isActive ? "停用" : "启用"}`);
      }}
      tone={isActive ? "danger" : "default"}
    />
  );
}

/** 去 GitHub 安装 App；还没有创建 App 时，先去创建。 */
async function goToGitHub(configurationStatus: string | undefined) {
  if (configurationStatus !== "notConfigured") {
    try {
      const { url } = await fetchGitHubInstallURL();
      window.location.assign(url);
      return;
    } catch (error) {
      // App 配置被清空时安装地址返回 503，改走创建 App 的流程。
      const isNotConfigured =
        error instanceof CodeSourceAPIError &&
        error.payload?.error === "code source auth not configured";
      if (!isNotConfigured) throw error;
    }
  }
  // GitHub 要求用表单提交 App 的配置。
  const { actionUrl, manifest } = await fetchGitHubAppManifest();
  const form = document.createElement("form");
  form.action = actionUrl;
  form.method = "post";
  const input = document.createElement("input");
  input.name = "manifest";
  input.type = "hidden";
  input.value = manifest;
  form.appendChild(input);
  document.body.appendChild(form);
  form.submit();
}
