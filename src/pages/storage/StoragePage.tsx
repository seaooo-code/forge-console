import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HardDrive, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { fetchAllStorageConfigurationsSnapshot } from "@/api/storage-configurations";
import { DeleteDialog } from "@/components/common/DeleteDialog";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { listHref } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";
import type { StorageConfigRecord } from "@/types/storage";

import { deleteStorageConfiguration, storageSnapshotQueryKey } from "./api/storage-snapshot";
import { StorageDialog } from "./components/StorageDialog";

export function StoragePage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canManage = usePermission().can("storage:manage");
  const storageQuery = useQuery({
    queryFn: fetchAllStorageConfigurationsSnapshot,
    queryKey: storageSnapshotQueryKey,
  });
  const { data: environmentsSnapshot } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const [dialog, setDialog] = useState<{
    kind: "delete" | "edit";
    storage: StorageConfigRecord;
  } | null>(null);
  // 环境还没读到时为 undefined，不能当成没有环境在用。
  const environmentsUsing = (storage: StorageConfigRecord) =>
    environmentsSnapshot?.environments
      .filter((environment) => environment.storageConfigurationId === storage.id)
      .map((environment) => environment.name)
      .join("、");

  const addButton = canManage ? (
    <Button asChild size="lg">
      <Link to="/storage/new">
        <Plus />
        添加存储
      </Link>
    </Button>
  ) : null;

  return (
    <>
      <PageFrame
        actions={addButton}
        parent={{ href: "/settings", label: "设置" }}
        summary="构建出来的包放在这里，App 也从这里下载"
        title="存储"
      >
        <EntityList
          empty={
            <PageEmptyState
              description="先添加一份存储，才能新建环境。"
              icon={HardDrive}
              title="还没有存储"
            />
          }
          errorTitle="存储加载失败"
          items={storageQuery.data?.configurations}
          query={storageQuery}
        >
          {(storage) => {
            const usedBy = environmentsUsing(storage);
            return (
              <EntityCard
                actions={
                  canManage ? (
                    <>
                      <Button
                        onClick={() => setDialog({ kind: "edit", storage })}
                        type="button"
                        variant="outline"
                      >
                        <Pencil />
                        编辑
                      </Button>
                      <Button
                        aria-label={`删除 ${storage.name}`}
                        onClick={() => setDialog({ kind: "delete", storage })}
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : null
                }
                icon={HardDrive}
                key={storage.id}
                meta={[
                  { label: "服务地址", value: storage.endpoint },
                  { label: "下载地址", value: storage.publicBaseUrl || "由 Forge 转发" },
                  { label: "负责人", value: storage.owner || "没有" },
                  usedBy !== undefined && { label: "使用它的环境", value: usedBy || "没有" },
                ]}
                status={
                  storage.status === "healthy" ? null : (
                    <StatusChip
                      className="bg-background"
                      kind={storage.status === "error" ? "failed" : "canceled"}
                    >
                      {storage.status === "error" ? "连接异常" : "已停用"}
                    </StatusChip>
                  )
                }
                sub={`${storage.bucket}，${storage.region}`}
                title={storage.name}
              />
            );
          }}
        </EntityList>
      </PageFrame>

      {isCreating && canManage ? (
        <StorageDialog
          onClose={() => navigate(listHref("/storage"), { replace: true })}
          onSaved={(storage) => {
            navigate(listHref("/storage"), { replace: true });
            showToast(`${storage.name} 已添加`);
          }}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <StorageDialog
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            showToast("已保存");
          }}
          storage={dialog.storage}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          blockedReason={
            environmentsUsing(dialog.storage)
              ? `${environmentsUsing(dialog.storage)}环境正在使用它。要先给这些环境换一份存储。`
              : undefined
          }
          description="只删除这里的配置，存储里的文件不会动。"
          name={dialog.storage.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteStorageConfiguration(dialog.storage.id);
            await queryClient.invalidateQueries({ queryKey: storageSnapshotQueryKey });
            setDialog(null);
            showToast(`${dialog.storage.name} 已删除`);
          }}
        />
      ) : null}
    </>
  );
}
