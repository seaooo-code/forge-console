import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, Pencil, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { PageErrorState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listHref } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";

import {
  applicationDetailQueryKey,
  applicationsRootQueryKey,
} from "./api/application-list-filters";
import {
  deleteApplication,
  fetchApplicationDetailSnapshot,
  updateApplicationStatus,
} from "./api/applications-snapshot";
import { ApplicationFormDialog } from "./components/ApplicationFormDialog";
import { ApplicationIntegrationTab } from "./components/ApplicationIntegrationTab";
import { ApplicationMembersTab } from "./components/ApplicationMembersTab";
import { ApplicationNotificationsTab } from "./components/ApplicationNotificationsTab";
import { ApplicationOverviewTab } from "./components/ApplicationOverviewTab";
import { PackageSigningCard } from "./components/PackageSigningCard";
import { ReleaseChannelsCard } from "./components/ReleaseChannelsCard";
import { ReleaseHealthCard } from "./components/ReleaseHealthCard";
import type { ApplicationWithDetail } from "./types";

const parent = { href: "/apps", label: "应用" };

export function ApplicationDetailPage({ applicationSlug }: { applicationSlug: string }) {
  const { data, error, refetch } = useQuery({
    queryFn: () => fetchApplicationDetailSnapshot(applicationSlug),
    queryKey: applicationDetailQueryKey(applicationSlug),
  });
  const application = data?.applications[0];
  const detail = application && data.details[application.slug];

  if (application && detail)
    return <ApplicationDetailView application={application} detail={detail} />;
  return (
    <PageFrame parent={parent} title="应用详情">
      {error ? (
        <PageErrorState
          message={error.message}
          onRetry={() => void refetch()}
          title="应用加载失败"
        />
      ) : (
        <div className="h-110 animate-pulse rounded-[22px] bg-card" />
      )}
    </PageFrame>
  );
}

function ApplicationDetailView({ application, detail }: ApplicationWithDetail) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = usePermission();
  const [dialog, setDialog] = useState<"delete" | "edit" | "status" | null>(null);
  const isOffline = application.status === "已下线";
  const canUpdate = can("application:update", detail.id);
  const memberCount = new Set(detail.members.map((member) => member.user.id)).size;
  const refresh = () => queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey });

  return (
    <>
      <PageFrame
        actions={
          <>
            {canUpdate ? (
              <Button onClick={() => setDialog("edit")} size="lg" type="button" variant="outline">
                <Pencil />
                编辑
              </Button>
            ) : null}
            <Button asChild size="lg">
              <Link to={`/?applicationId=${encodeURIComponent(detail.id)}`}>
                <LayoutGrid />
                看线上现状
              </Link>
            </Button>
          </>
        }
        parent={parent}
        summary={detail.description || "没有说明"}
        title={application.name}
      >
        <Tabs className="gap-4" defaultValue="overview">
          <TabsList className="max-lg:w-full">
            <TabsTrigger className="max-lg:px-3" value="overview">
              概览
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="members">
              成员 {memberCount}
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="release">
              发布设置
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="notifications">
              通知
            </TabsTrigger>
            <TabsTrigger className="max-lg:px-3" value="integration">
              客户端接入
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <ApplicationOverviewTab application={application} detail={detail} />
            <div className="mt-6 flex flex-wrap gap-2">
              {can("application:status", detail.id) ? (
                <Button onClick={() => setDialog("status")} type="button" variant="outline">
                  <Power />
                  {isOffline ? "重新上线" : "下线应用"}
                </Button>
              ) : null}
              {can("application:delete", detail.id) ? (
                <Button onClick={() => setDialog("delete")} type="button" variant="danger-outline">
                  <Trash2 />
                  删除应用
                </Button>
              ) : null}
            </div>
          </TabsContent>
          <TabsContent value="members">
            <ApplicationMembersTab
              applicationId={detail.id}
              canManage={can("application:member:manage", detail.id)}
              members={detail.members}
            />
          </TabsContent>
          <TabsContent value="release">
            <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
              <div className="grid gap-3 lg:gap-4">
                <ReleaseChannelsCard applicationSlug={application.slug} canManage={canUpdate} />
                <ReleaseHealthCard applicationSlug={application.slug} canManage={canUpdate} />
              </div>
              <PackageSigningCard applicationSlug={application.slug} canManage={canUpdate} />
            </div>
          </TabsContent>
          <TabsContent value="notifications">
            <ApplicationNotificationsTab applicationSlug={application.slug} canManage={canUpdate} />
          </TabsContent>
          <TabsContent value="integration">
            <ApplicationIntegrationTab endpoint={detail.clientIntegration.endpoint} />
          </TabsContent>
        </Tabs>
      </PageFrame>

      {dialog === "edit" ? (
        <ApplicationFormDialog
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            showToast("已保存");
          }}
          source={{ application, detail }}
        />
      ) : null}
      {dialog === "status" ? (
        <DeleteDialog
          confirmLabel={isOffline ? "重新上线" : "下线"}
          description={
            isOffline
              ? "App 会重新拿到各环境线上的版本。"
              : "App 会拿不到新版本，退回内置的版本。之后可以重新上线。"
          }
          name={application.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await updateApplicationStatus(application.slug, isOffline ? "running" : "offline");
            await refresh();
            setDialog(null);
            showToast(`${application.name} 已${isOffline ? "重新上线" : "下线"}`);
          }}
          tone={isOffline ? "default" : "danger"}
        />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog
          blockedReason={
            detail.modules.length
              ? `它下面还有 ${detail.modules.length} 个模块，要先删除这些模块。`
              : undefined
          }
          description="它的成员、渠道、密钥和通知会一起删除，不能恢复。"
          name={application.name}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteApplication(application.slug);
            navigate(listHref("/apps"), { replace: true });
            showToast(`${application.name} 已删除`);
            queryClient.removeQueries({ queryKey: applicationDetailQueryKey(application.slug) });
            await refresh();
          }}
        />
      ) : null}
    </>
  );
}
