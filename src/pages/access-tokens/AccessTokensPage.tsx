import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";
import { formatTime, relativeTime } from "@/utils";

import {
  accessTokensSnapshotQueryKey,
  createArtifactAccessToken,
  deleteArtifactAccessToken,
  fetchAccessTokensSnapshot,
  generateArtifactAccessToken,
  updateArtifactAccessTokenStatus,
} from "./api/access-tokens-snapshot";
import { CreateAccessTokenDialog, CreatedAccessTokenDialog } from "./components/AccessTokenDialogs";
import type { ArtifactAccessTokenRecord } from "./types";

type OpenDialog =
  | { kind: "create" }
  | { kind: "created"; name: string; plainToken: string }
  | { kind: "delete" | "status"; token: ArtifactAccessTokenRecord }
  | null;

const dayMilliseconds = 24 * 60 * 60 * 1000;

export function AccessTokensPage() {
  const queryClient = useQueryClient();
  const canManage = usePermission().can("access_token:manage");
  const query = useQuery({
    queryFn: fetchAccessTokensSnapshot,
    queryKey: accessTokensSnapshotQueryKey,
  });
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: accessTokensSnapshotQueryKey });

  return (
    <>
      <PageFrame
        actions={
          canManage ? (
            <Button onClick={() => setDialog({ kind: "create" })} size="lg" type="button">
              <Plus />
              新建令牌
            </Button>
          ) : null
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="App 拉取版本时要带上令牌，建议每个 App 用一个"
        title="访问令牌"
      >
        <EntityList
          empty={
            <PageEmptyState
              description="新建一个，交给 App 使用。"
              icon={KeyRound}
              title="还没有令牌"
            />
          }
          errorTitle="令牌加载失败"
          items={query.data?.tokens}
          query={query}
        >
          {(token) => {
            const isExpired = Boolean(token.expiresAt) && Date.parse(token.expiresAt) <= Date.now();
            const isActive = token.status === "active";
            return (
              <EntityCard
                actions={
                  canManage ? (
                    <>
                      <Button
                        onClick={() => setDialog({ kind: "status", token })}
                        type="button"
                        variant="outline"
                      >
                        {isActive ? "停用" : "启用"}
                      </Button>
                      <Button
                        aria-label={`删除 ${token.name}`}
                        onClick={() => setDialog({ kind: "delete", token })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : null
                }
                icon={KeyRound}
                key={token.id}
                meta={[
                  { label: "最近使用", value: relativeTime(token.lastUsedAt) || "还没有用过" },
                  { label: "到期", value: formatTime(token.expiresAt) || "不会到期" },
                  {
                    label: "创建",
                    value: [token.createdBy, formatTime(token.createdAt)]
                      .filter(Boolean)
                      .join("，"),
                  },
                ]}
                status={
                  <StatusChip
                    className="bg-background"
                    kind={isExpired ? "failed" : isActive ? "ok" : "canceled"}
                  >
                    {isExpired ? "已到期" : isActive ? "已启用" : "已停用"}
                  </StatusChip>
                }
                sub={<code className="font-mono">{token.tokenPreview}</code>}
                title={token.name}
              />
            );
          }}
        </EntityList>
      </PageFrame>

      {dialog?.kind === "create" ? (
        <CreateAccessTokenDialog
          onClose={() => setDialog(null)}
          onSubmit={async (form) => {
            const plainToken = await generateArtifactAccessToken();
            const { name } = await createArtifactAccessToken({
              expiresAt: form.durationDays
                ? new Date(Date.now() + form.durationDays * dayMilliseconds).toISOString()
                : undefined,
              name: form.name.trim(),
              token: plainToken,
            });
            setDialog({ kind: "created", name, plainToken });
            await refresh();
          }}
        />
      ) : null}
      {dialog?.kind === "created" ? (
        <CreatedAccessTokenDialog
          name={dialog.name}
          onClose={() => setDialog(null)}
          token={dialog.plainToken}
        />
      ) : null}
      {dialog?.kind === "status" ? (
        <DeleteDialog
          confirmLabel={dialog.token.status === "active" ? "停用" : "启用"}
          description={
            dialog.token.status === "active"
              ? "使用它的 App 会马上拿不到新版本，之后可以重新启用。"
              : "使用它的 App 可以重新拿到新版本。"
          }
          name={dialog.token.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const isActive = dialog.token.status === "active";
            await updateArtifactAccessTokenStatus(
              dialog.token.id,
              isActive ? "disabled" : "active",
            );
            await refresh();
            setDialog(null);
            showToast(`${dialog.token.name} 已${isActive ? "停用" : "启用"}`);
          }}
          tone={dialog.token.status === "active" ? "danger" : "default"}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          description={`${
            Date.now() - Date.parse(dialog.token.lastUsedAt) < dayMilliseconds
              ? `它 ${relativeTime(dialog.token.lastUsedAt)}还在使用。`
              : ""
          }删除后马上失效，不能恢复。不确定的话，可以先停用。`}
          name={dialog.token.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteArtifactAccessToken(dialog.token.id);
            await refresh();
            setDialog(null);
            showToast(`${dialog.token.name} 已删除`);
          }}
        />
      ) : null}
    </>
  );
}
