import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Smartphone } from "lucide-react";
import { useNavigate } from "react-router";

import { ConsoleSearchInput } from "@/components/common/ConsoleControls";
import { StatusChip } from "@/components/common/StatusChip";
import { EntityCard, PageEmptyState, PageErrorState, PageFrame } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { listHref, useListParams } from "@/hooks/use-list-params";
import { usePermission } from "@/hooks/use-permission";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import { applicationsAllQueryKey } from "./api/application-list-filters";
import { fetchAllApplicationsSnapshot } from "./api/applications-snapshot";
import { ApplicationFormDialog } from "./components/ApplicationFormDialog";
import { applicationStatusChipKinds } from "./constants";

/** 应用不多时一眼看完，超过这个数才显示搜索框。 */
const searchThreshold = 6;

export function ApplicationsPage({ isCreating = false }: { isCreating?: boolean }) {
  const navigate = useNavigate();
  const { can } = usePermission();
  const { filters, setFilters } = useListParams({ q: "" });
  const { data, error, refetch } = useQuery({
    queryFn: () => fetchAllApplicationsSnapshot(),
    queryKey: applicationsAllQueryKey,
  });
  const applications = data?.applications;
  const keyword = filters.q.trim().toLowerCase();
  const visibleApplications = applications?.filter((application) =>
    [application.name, application.slug, application.owner].some((text) =>
      text.toLowerCase().includes(keyword),
    ),
  );
  const canCreate = can("application:create");
  const createButton = (
    <Button onClick={() => navigate("/apps/new")} size="lg" type="button">
      <Plus />
      新建应用
    </Button>
  );

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !applications) {
    content = (
      <PageErrorState message={error.message} onRetry={() => void refetch()} title="应用加载失败" />
    );
  } else if (applications?.length === 0) {
    content = (
      <PageEmptyState
        action={canCreate ? createButton : undefined}
        description="先登记你的 App，再给它添加模块。"
        icon={Smartphone}
        title="还没有应用"
      />
    );
  } else if (visibleApplications?.length === 0) {
    content = (
      <PageEmptyState
        action={
          <Button onClick={() => setFilters({ q: "" })} type="button" variant="outline">
            清除搜索
          </Button>
        }
        description="换个词试试，可以搜名称、标识和负责人。"
        icon={Search}
        title={`没有找到“${filters.q.trim()}”`}
      />
    );
  } else if (visibleApplications) {
    content = (
      <ul className="m-0 grid list-none gap-3 p-0">
        {visibleApplications.map((application) => (
          <EntityCard
            href={`/apps/${encodeURIComponent(application.slug)}`}
            icon={Smartphone}
            key={application.id}
            meta={[
              { label: "平台", value: application.platform },
              { label: "模块", value: `${application.moduleCount} 个` },
              { label: "负责人", value: application.owner || "没有" },
              { label: "创建时间", value: formatTime(application.createdAt) },
            ]}
            status={
              <StatusChip
                className="bg-background"
                kind={applicationStatusChipKinds[application.status]}
              >
                {application.status}
              </StatusChip>
            }
            sub={<code className="font-mono">{application.slug}</code>}
            title={application.name}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageFrame
        actions={canCreate && applications?.length ? createButton : null}
        summary={applications ? `${applications.length} 个应用，每个应用对应一个 App` : "正在加载"}
        title="应用"
        toolbar={
          applications && applications.length > searchThreshold ? (
            <ConsoleSearchInput
              className="max-lg:w-full"
              onChange={(q) => setFilters({ q })}
              placeholder="搜索名称、标识、负责人"
              value={filters.q}
            />
          ) : null
        }
      >
        {content}
      </PageFrame>
      {isCreating ? (
        <ApplicationFormDialog
          onClose={() => navigate(listHref("/apps"), { replace: true })}
          onSaved={(application) => {
            showToast(`${application.name} 已创建，接着给它添加模块`);
            navigate(`/apps/${encodeURIComponent(application.slug)}`, { replace: true });
          }}
        />
      ) : null}
    </>
  );
}
