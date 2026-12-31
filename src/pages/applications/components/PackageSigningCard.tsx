import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Trash2 } from "lucide-react";
import { useState } from "react";

import { CheckField } from "@/components/common/CheckField";
import { CopyableCode } from "@/components/common/CopyableCode";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import {
  applicationSigningQueryKey,
  createSigningKey,
  deleteSigningKey,
  fetchApplicationSigning,
  type SigningKey,
  updateApplicationSigning,
} from "../api/application-signing";

export function PackageSigningCard({
  applicationSlug,
  canManage,
}: {
  applicationSlug: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const queryKey = applicationSigningQueryKey(applicationSlug);
  const { data: signing, error } = useQuery({
    queryFn: () => fetchApplicationSigning(applicationSlug),
    queryKey,
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SigningKey | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const requireSigned = useMutation({
    mutationFn: async (isRequired: boolean) => {
      await updateApplicationSigning(applicationSlug, isRequired);
      await refresh();
    },
    onSuccess: (_, isRequired) =>
      showToast(isRequired ? "以后只能发布签过名的构建" : "没有签名的构建也可以发布了"),
  });
  const keys = signing?.keys ?? [];
  const hasActiveKey = keys.some((key) => key.status === "active");
  const failure = error ?? requireSigned.error;

  return (
    <SectionCard
      actions={
        canManage && signing ? (
          <Button onClick={() => setIsGenerating(true)} type="button" variant="outline">
            <KeyRound />
            {hasActiveKey ? "换一把密钥" : "生成密钥"}
          </Button>
        ) : null
      }
      title="包签名"
    >
      <p className="m-0 mb-3 text-muted-foreground text-sm">
        签名后，App 用公钥就能确认拿到的包没有被替换。
      </p>
      {failure ? (
        <Alert className="mb-3" variant="danger">
          {failure.message}
        </Alert>
      ) : null}
      {signing && !keys.length ? (
        <p className="m-0 mb-3 text-sm">还没有密钥，现在的构建都不带签名。</p>
      ) : null}
      {keys.length ? (
        <ul className="m-0 mb-3 grid list-none gap-4 p-0">
          {keys.map((key) => (
            <li className="text-sm" key={key.keyId}>
              <div className="mb-1.5 flex min-h-9 items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-medium font-mono">{key.keyId}</code>
                    <StatusChip
                      className="bg-background"
                      kind={key.status === "active" ? "ok" : "canceled"}
                    >
                      {key.status === "active" ? "使用中" : "已停用"}
                    </StatusChip>
                  </div>
                  <p className="m-0 mt-0.5 text-muted-foreground text-xs">
                    签过 {key.signedBuilds} 个构建，
                    {key.createdBy?.name ? `${key.createdBy.name} ` : ""}
                    {formatTime(key.createdAt)} 创建
                  </p>
                </div>
                {canManage && key.status === "retired" ? (
                  <Button
                    aria-label={`删除密钥 ${key.keyId}`}
                    onClick={() => setDeleteTarget(key)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </div>
              <CopyableCode label={`公钥 ${key.keyId}`} value={key.publicKey} />
            </li>
          ))}
        </ul>
      ) : null}
      {signing ? (
        <CheckField
          checked={signing.requireSignedReleases}
          disabled={
            !canManage ||
            requireSigned.isPending ||
            // 没有密钥时不能打开，但已经打开的可以关掉。
            !(hasActiveKey || signing.requireSignedReleases)
          }
          hint={hasActiveKey ? "打开后，没有签名的构建不能发布，也不能回退到它" : "要先生成密钥"}
          id="require-signed-releases"
          label="只允许发布签过名的构建"
          onChange={(checked) => requireSigned.mutate(checked)}
        />
      ) : null}

      {isGenerating ? (
        <DeleteDialog
          confirmLabel={hasActiveKey ? "换新密钥" : "生成密钥"}
          description={
            hasActiveKey
              ? "新构建马上改用新密钥签名。只认识旧公钥的 App 会拒绝新的包，所以要先发布一版同时认识两把公钥的 App。"
              : "以后的构建会用它签名。App 里要写入它的公钥，才能校验签名。"
          }
          onClose={() => setIsGenerating(false)}
          onConfirm={async () => {
            await createSigningKey(applicationSlug);
            await refresh();
            setIsGenerating(false);
            showToast("新密钥已启用");
          }}
          title={hasActiveKey ? "换一把新密钥？" : "生成签名密钥？"}
          tone="default"
        />
      ) : null}
      {deleteTarget ? (
        <DeleteDialog
          description={`它签过的 ${deleteTarget.signedBuilds} 个构建仍然保留签名。`}
          name={`密钥 ${deleteTarget.keyId}`}
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await deleteSigningKey(applicationSlug, deleteTarget.keyId);
            await refresh();
            setDeleteTarget(null);
            showToast("密钥已删除");
          }}
        />
      ) : null}
    </SectionCard>
  );
}
