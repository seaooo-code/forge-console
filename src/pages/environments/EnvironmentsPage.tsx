import { useQuery } from "@tanstack/react-query";
import { Layers3, Pencil, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { EnvironmentIconTile } from "@/components/common/EnvironmentIcon";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { updateModeLabels } from "@/constants";
import { listHref } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";

import {
  environmentsSnapshotQueryKey,
  fetchEnvironmentsSnapshot,
} from "./api/environments-snapshot";
import { EnvironmentDialog } from "./components/EnvironmentDialog";
import { environmentIconOptions, toneOptions } from "./constants";
import type { RuntimeEnvironment } from "./types";

export function EnvironmentsPage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const canManage = usePermission().can("environment:manage");
  const query = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const environments = query.data?.environments;
  const [editing, setEditing] = useState<RuntimeEnvironment | null>(null);

  return (
    <>
      <PageFrame
        actions={
          canManage ? (
            <Button asChild size="lg">
              <Link to="/environments/new">
                <Plus />
                新建环境
              </Link>
            </Button>
          ) : null
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="每个环境的存储、发布保护和提测单开关"
        title="环境"
      >
        <EntityList
          empty={
            <PageEmptyState
              description="建好环境并选一份存储后，模块才能在这个环境构建和发布。"
              icon={Layers3}
              title="还没有环境"
            />
          }
          errorTitle="环境加载失败"
          items={environments}
          query={query}
        >
          {(environment) => (
            <EntityCard
              actions={
                canManage ? (
                  <Button
                    aria-label={`编辑 ${environment.name}`}
                    onClick={() => setEditing(environment)}
                    type="button"
                    variant="outline"
                  >
                    <Pencil />
                    编辑
                  </Button>
                ) : null
              }
              icon={
                <EnvironmentIconTile
                  icon={environment.icon}
                  label={`${environmentIconOptions.find((option) => option.value === environment.icon)?.label ?? ""}图标，颜色${toneOptions.find((option) => option.value === environment.tone)?.label ?? ""}`}
                  tone={environment.tone}
                />
              }
              key={environment.id}
              meta={[
                { label: "存储", value: environment.storageConfigurationName || "还没有选" },
                {
                  label: "谁能发布",
                  value: environment.protected
                    ? "负责人、发布、发布管理员"
                    : "有发布权限的人都可以",
                },
                { label: "提测单", value: environment.allowTestPlans ? "已开放" : "没有开放" },
                { label: "默认生效时间", value: updateModeLabels[environment.defaultUpdateMode] },
              ]}
              status={
                environment.protected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-xs">
                    <ShieldCheck aria-hidden="true" className="size-3.5" />
                    发布受保护
                  </span>
                ) : null
              }
              sub={
                <>
                  <span className="font-mono">{environment.id}</span>
                  {environment.description ? `，${environment.description}` : ""}
                </>
              }
              title={environment.name}
            />
          )}
        </EntityList>
      </PageFrame>

      {isCreating && canManage && environments ? (
        <EnvironmentDialog
          environments={environments}
          onClose={() => navigate(listHref("/environments"), { replace: true })}
          onSaved={(environment) => {
            navigate(listHref("/environments"), { replace: true });
            showToast(`${environment.name}已创建，在应用里启用后才会出现在线上现状`);
          }}
        />
      ) : null}
      {editing && environments ? (
        <EnvironmentDialog
          environment={editing}
          environments={environments}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showToast("已保存");
          }}
        />
      ) : null}
    </>
  );
}
