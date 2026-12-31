import { useQuery } from "@tanstack/react-query";
import { Building2, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, EntityList, PageEmptyState, PageFrame } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listHref } from "@/hooks/use-list-params";
import { useAuthStore } from "@/store/use-auth-store";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import { fetchTenants, tenantsQueryKey } from "./api";
import { TenantFormDialog } from "./components/TenantFormDialog";
import type { Tenant } from "./types";

export function TenantsPage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const currentTenantId = useAuthStore((state) => state.session?.activeTenant.id);
  const query = useQuery({ queryFn: fetchTenants, queryKey: tenantsQueryKey });
  const [editing, setEditing] = useState<Tenant | null>(null);

  return (
    <>
      <PageFrame
        actions={
          <Button asChild size="lg">
            <Link to="/tenants/new">
              <Plus />
              新建租户
            </Link>
          </Button>
        }
        parent={{ href: "/settings", label: "设置" }}
        summary="每个租户的用户、角色和登录方式互相独立"
        title="租户"
      >
        <EntityList
          empty={
            <PageEmptyState
              description="新建后，用户可以在登录页选择它登录。"
              icon={Building2}
              title="还没有租户"
            />
          }
          errorTitle="租户加载失败"
          items={query.data}
          query={query}
        >
          {(tenant) => (
            <EntityCard
              actions={
                <Button
                  aria-label={`编辑 ${tenant.name}`}
                  onClick={() => setEditing(tenant)}
                  type="button"
                  variant="outline"
                >
                  <Pencil />
                  编辑
                </Button>
              }
              icon={Building2}
              key={tenant.id}
              meta={[
                {
                  label: "登录方式",
                  value:
                    tenant.authProviders
                      .map((provider) => (provider === "local" ? "本地账号" : "飞书"))
                      .join("、") || "还没有",
                },
                { label: "排序", value: tenant.sortOrder },
                { label: "创建时间", value: formatTime(tenant.createdAt) },
              ]}
              status={
                <>
                  <StatusChip
                    className="bg-background"
                    kind={tenant.status === "active" ? "ok" : "canceled"}
                  >
                    {tenant.status === "active" ? "已启用" : "已停用"}
                  </StatusChip>
                  {tenant.id === currentTenantId ? (
                    <Badge className="bg-background" variant="secondary">
                      你在这里
                    </Badge>
                  ) : null}
                </>
              }
              sub={<span className="font-mono">{tenant.id}</span>}
              title={tenant.name}
            />
          )}
        </EntityList>
      </PageFrame>

      {isCreating ? (
        <TenantFormDialog
          onClose={() => navigate(listHref("/tenants"), { replace: true })}
          onSaved={(tenant) => {
            navigate(listHref("/tenants"), { replace: true });
            showToast(`${tenant.name} 已创建`);
          }}
        />
      ) : null}
      {editing ? (
        <TenantFormDialog
          isCurrent={editing.id === currentTenantId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showToast("已保存");
          }}
          tenant={editing}
        />
      ) : null}
    </>
  );
}
