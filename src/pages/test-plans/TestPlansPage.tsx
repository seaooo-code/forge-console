import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import {
  DataTable,
  FilterPills,
  PageEmptyState,
  PageErrorState,
  PageFrame,
  RecordRow,
  RecordTile,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useApplicationScope } from "@/hooks/use-application-scope";
import { useListParams } from "@/hooks/use-list-params";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";
import { showToast } from "@/store/use-toast-store";

import { fetchTestPlans, testPlansQueryKey } from "./api";
import { TestPlanCreateDialog } from "./components/TestPlanCreateDialog";
import { buildTestPlansColumnDefs, describeTestPlanExpiry } from "./components/TestPlansColumns";
import type { TestPlanListFilters } from "./types";

/** 提测单列表：按选中的应用过滤，默认只看进行中的提测单。 */
export function TestPlansPage() {
  const navigate = useNavigate();
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const applicationId = useApplicationScope();
  const { filters, setFilters } = useListParams({ status: "open" });
  const [isCreating, setIsCreating] = useState(false);
  const openFilters: TestPlanListFilters = { applicationId, environment: "", status: "open" };
  const closedFilters: TestPlanListFilters = { ...openFilters, status: "closed" };
  const openPlans = useQuery({
    queryFn: () => fetchTestPlans(openFilters),
    queryKey: testPlansQueryKey(openFilters),
  });
  const closedPlans = useQuery({
    queryFn: () => fetchTestPlans(closedFilters),
    queryKey: testPlansQueryKey(closedFilters),
  });
  const isOpenList = filters.status !== "closed";
  const { data, error, refetch } = isOpenList ? openPlans : closedPlans;
  const plans = data?.testPlans ?? [];
  const columnDefs = useMemo(() => buildTestPlansColumnDefs(!applicationId), [applicationId]);

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !data) {
    content = (
      <PageErrorState
        message={error.message}
        onRetry={() => void refetch()}
        title="提测单加载失败"
      />
    );
  } else if (data && plans.length === 0) {
    content = (
      <PageEmptyState
        description="一个需求一张：选好模块分支，再加测试账号，App 就能拿到这些构建。"
        icon={ClipboardList}
        title={isOpenList ? "没有进行中的提测单" : "没有结束的提测单"}
      />
    );
  } else if (data) {
    content = isPhone ? (
      <ul className="m-0 list-none p-0">
        {plans.map((plan) => (
          <RecordRow
            key={plan.id}
            leading={
              <RecordTile>
                <ClipboardList />
              </RecordTile>
            }
            sub={`${plan.environmentName || plan.environment}，${plan.itemCount} 个模块，${plan.memberCount} 人`}
            title={plan.name}
            to={`/test-plans/${encodeURIComponent(plan.id)}`}
            trailing={
              <span className="shrink-0 text-muted-foreground text-sm">
                {describeTestPlanExpiry(plan)}
              </span>
            }
          />
        ))}
      </ul>
    ) : (
      <DataTable
        columnDefs={columnDefs}
        getRowId={({ data: plan }) => plan.id}
        onRowClicked={({ data: plan }) =>
          plan && navigate(`/test-plans/${encodeURIComponent(plan.id)}`)
        }
        rowActionSelector="a"
        rows={plans}
      />
    );
  }

  return (
    <>
      <PageFrame
        actions={
          <Button onClick={() => setIsCreating(true)} size="lg" type="button">
            <Plus />
            新建提测单
          </Button>
        }
        filters={
          <FilterPills
            items={[
              { count: openPlans.data?.pagination.total, id: "open", label: "进行中" },
              { count: closedPlans.data?.pagination.total, id: "closed", label: "已结束" },
            ]}
            onChange={(status) => setFilters({ status })}
            value={isOpenList ? "open" : "closed"}
          />
        }
        scoped
        summary="测试账号先拿到指定分支的构建，不影响其他人"
        title="提测单"
      >
        {content}
      </PageFrame>
      {isCreating ? (
        <TestPlanCreateDialog
          applicationId={applicationId}
          onClose={() => setIsCreating(false)}
          onCreated={(id) => {
            setIsCreating(false);
            showToast("提测单已创建，接着加模块和测试账号");
            navigate(`/test-plans/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </>
  );
}
