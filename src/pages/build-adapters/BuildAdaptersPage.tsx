import { useQuery } from "@tanstack/react-query";
import { Plus, Puzzle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { listHref } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";
import { relativeTime } from "@/utils";

import { buildAdaptersQueryKey, fetchBuildAdapters } from "./api/build-adapters-snapshot";
import { BuildAdapterInfoDialog } from "./components/BuildAdapterInfoDialog";
import { BuildAdapterStatusDialog } from "./components/BuildAdapterStatusDialog";
import type { BuildAdapter } from "./types";

export function BuildAdaptersPage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const canManage = usePermission().can("build_adapter:manage");
  const query = useQuery({
    queryFn: () => fetchBuildAdapters(""),
    queryKey: buildAdaptersQueryKey(""),
  });
  const [statusTarget, setStatusTarget] = useState<BuildAdapter | null>(null);

  return (
    <>
      <PageFrame
        actions={
          canManage ? (
            <Button onClick={() => navigate("/build-adapters/new")} size="lg" type="button">
              <Plus />
              新建适配器
            </Button>
          ) : null
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="写好一份构建步骤，多个模块共用，仓库里不用再放 Dockerfile"
        title="构建适配器"
      >
        <EntityList
          empty={
            <PageEmptyState
              description="新建一个，模块就可以选用它来构建。"
              icon={Puzzle}
              title="还没有适配器"
            />
          }
          errorTitle="适配器加载失败"
          items={query.data}
          query={query}
        >
          {(adapter) => {
            const isActive = adapter.status === "active";
            return (
              <EntityCard
                actions={
                  canManage ? (
                    <Button
                      onClick={() => setStatusTarget(adapter)}
                      type="button"
                      variant="outline"
                    >
                      {isActive ? "停用" : "启用"}
                    </Button>
                  ) : null
                }
                href={`/build-adapters/${encodeURIComponent(adapter.id)}`}
                icon={Puzzle}
                key={adapter.id}
                meta={[
                  { label: "版本", value: `第 ${adapter.version} 版` },
                  {
                    label: "使用它的模块",
                    value: adapter.moduleCount ? `${adapter.moduleCount} 个` : "没有",
                  },
                  {
                    label: "更新",
                    value: [adapter.updatedBy?.name, relativeTime(adapter.updatedAt)]
                      .filter(Boolean)
                      .join("，"),
                  },
                ]}
                status={
                  <StatusChip className="bg-background" kind={isActive ? "ok" : "canceled"}>
                    {isActive ? "已启用" : "已停用"}
                  </StatusChip>
                }
                sub={adapter.description || "没有说明"}
                title={adapter.name}
              />
            );
          }}
        </EntityList>
      </PageFrame>
      {isCreating ? (
        <BuildAdapterInfoDialog
          onClose={() => navigate(listHref("/build-adapters"), { replace: true })}
          onSaved={(adapter) => {
            showToast(`${adapter.name} 已创建，接着改构建步骤`);
            navigate(`/build-adapters/${encodeURIComponent(adapter.id)}`, { replace: true });
          }}
        />
      ) : null}
      {statusTarget ? (
        <BuildAdapterStatusDialog adapter={statusTarget} onClose={() => setStatusTarget(null)} />
      ) : null}
    </>
  );
}
