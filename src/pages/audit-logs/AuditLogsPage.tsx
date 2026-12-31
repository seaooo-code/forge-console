import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ScrollText, Search } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router";

import { FilterSelect } from "@/components/common/FilterSelect";
import {
  DataTable,
  PageEmptyState,
  PageErrorState,
  PageFrame,
  RecordRow,
  TablePagination,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useListParams } from "@/hooks/use-list-params";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";
import { relativeTime } from "@/utils";

import { auditLogsQueryKey, fetchAuditLogs } from "./api";
import { AuditLogDialog } from "./components/AuditLogDialog";
import { auditLogsColumnDefs } from "./components/AuditLogsColumns";
import { AuditResultChip } from "./components/AuditResultChip";
import { auditResourceTypeOptions, auditResultOptions } from "./constants";
import type { AuditLogsFilters } from "./types";
import { describeAuditResource, getAuditActionLabel } from "./utils";

const emptyFilters = { resourceType: "", result: "" };

export function AuditLogsPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { logId } = useParams<{ logId: string }>();
  const isPhone = useMediaQuery(phoneLayoutQuery);
  const params = useListParams(emptyFilters);
  const { page, pageSize, setFilters } = params;
  const filters = params.filters as AuditLogsFilters;
  const {
    data: snapshot,
    error,
    refetch,
  } = useQuery({
    placeholderData: keepPreviousData,
    queryFn: () => fetchAuditLogs({ ...filters, page, pageSize }),
    queryKey: [...auditLogsQueryKey, filters, page, pageSize],
  });
  const logHref = (id: number) => `/audit-logs/${id}${search}`;

  let content = <div className="h-110 animate-pulse rounded-[22px] bg-card" />;
  if (error && !snapshot) {
    content = (
      <PageErrorState
        message={error.message}
        onRetry={() => void refetch()}
        title="审计日志加载失败"
      />
    );
  } else if (snapshot?.pagination.total === 0) {
    content =
      filters.resourceType || filters.result ? (
        <PageEmptyState
          action={
            <Button onClick={() => setFilters(emptyFilters)} type="button" variant="outline">
              清除筛选
            </Button>
          }
          description="换个条件，或者清除全部筛选。"
          icon={Search}
          title="没有符合条件的记录"
        />
      ) : (
        <PageEmptyState
          description="有人登录或修改内容后，会记在这里。"
          icon={ScrollText}
          title="还没有记录"
        />
      );
  } else if (snapshot) {
    content = (
      <>
        {isPhone ? (
          <ul className="m-0 list-none p-0">
            {snapshot.logs.map((log) => (
              <RecordRow
                key={log.id}
                sub={`${log.actorName || log.actorUserId}，${relativeTime(log.createdAt)}，${describeAuditResource(log)}`}
                title={getAuditActionLabel(log.action)}
                to={logHref(log.id)}
                trailing={<AuditResultChip log={log} />}
              />
            ))}
          </ul>
        ) : (
          <DataTable
            columnDefs={auditLogsColumnDefs}
            getRowId={({ data }) => String(data.id)}
            onRowClicked={({ data }) => data && navigate(logHref(data.id))}
            rows={snapshot.logs}
          />
        )}
        <TablePagination
          onPageChange={params.setPage}
          onPageSizeChange={params.setPageSize}
          page={page}
          pageSize={pageSize}
          total={snapshot.pagination.total}
        />
      </>
    );
  }

  return (
    <>
      <PageFrame
        parent={{ href: "/settings", label: "设置" }}
        summary="谁在什么时候改了什么，失败的操作也会记，保留 365 天"
        title="审计日志"
        toolbar={
          <>
            <FilterSelect
              allLabel="全部对象"
              onChange={(resourceType) => setFilters({ resourceType })}
              options={auditResourceTypeOptions}
              value={filters.resourceType}
            />
            <FilterSelect
              allLabel="全部结果"
              onChange={(result) => setFilters({ result })}
              options={auditResultOptions}
              value={filters.result}
            />
          </>
        }
      >
        {content}
      </PageFrame>
      {logId ? (
        <AuditLogDialog
          key={logId}
          logId={logId}
          onClose={() => navigate(`/audit-logs${search}`)}
        />
      ) : null}
    </>
  );
}
