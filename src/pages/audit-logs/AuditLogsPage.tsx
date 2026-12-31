import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck, RefreshCw, Shapes } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ConsoleClearableFilterSelect } from "@/components/common/ConsoleControls";
import { EmptyState } from "@/components/common/StateBlock";
import {
  Canvas,
  DataTable,
  ErrorMessage,
  FilterBar,
  ListHeader,
  PageCrumb,
  SidePanel,
  SummaryStats,
  TablePagination,
} from "@/components/layout";
import { Button } from "@/components/ui/button";
import { usePagination } from "@/hooks/use-pagination";
import { cn } from "@/lib/utils";

import { auditLogsQueryKey, fetchAuditLogs } from "./api";
import { AuditLogDetailPanel } from "./components/AuditLogDetailPanel";
import { buildAuditLogsColumnDefs } from "./components/AuditLogsColumns";
import { auditResourceTypeOptions, auditResultOptions } from "./constants";
import type { AuditLogResult, AuditLogsFilters } from "./types";

type AuditLogsPageProps = {
  onSelectLog: (logId: string | null) => void;
  selectedLogId?: string;
};

export function AuditLogsPage({ onSelectLog, selectedLogId }: AuditLogsPageProps) {
  const [filters, setFilters] = useState<AuditLogsFilters>({ resourceType: "", result: "" });
  const { clampPage, page, pageSize, resetPage, setPage, setPageSize } = usePagination();
  const {
    data: snapshot,
    error,
    isFetching,
    refetch,
  } = useQuery({
    placeholderData: keepPreviousData,
    queryFn: () => fetchAuditLogs({ ...filters, page, pageSize }),
    queryKey: [...auditLogsQueryKey, filters, page, pageSize],
  });

  useEffect(() => {
    if (snapshot) {
      clampPage(snapshot.pagination.total);
    }
  }, [clampPage, snapshot]);

  const updateFilters = (patch: Partial<AuditLogsFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    resetPage();
  };
  const hasPanel = Boolean(selectedLogId);
  const columnDefs = useMemo(() => buildAuditLogsColumnDefs(hasPanel), [hasPanel]);

  return (
    <>
      <Canvas className={cn(hasPanel && "hidden xl:block")}>
        <PageCrumb parent={{ href: "/settings", label: "设置" }} title="审计日志" />
        <div className="flex flex-col gap-5">
          <ListHeader
            title="审计日志"
            summary={
              <SummaryStats
                items={[{ id: "total", label: "条记录", value: snapshot?.pagination.total ?? "-" }]}
              />
            }
            actions={
              <Button
                variant="outline"
                size="icon"
                aria-label="刷新审计日志"
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                <RefreshCw className={cn(isFetching && "animate-spin")} />
              </Button>
            }
          />
          <p className="m-0 text-muted-foreground text-sm">
            控制台的写操作和登录、切换租户都会记录，失败的尝试也记。请求里的密钥已脱敏，保留 365
            天。
          </p>

          <FilterBar
            primary={
              <>
                <ConsoleClearableFilterSelect
                  icon={Shapes}
                  label="资源"
                  value={filters.resourceType}
                  options={auditResourceTypeOptions}
                  clearLabel="清空资源筛选"
                  onClear={() => updateFilters({ resourceType: "" })}
                  onValueChange={(resourceType) => updateFilters({ resourceType })}
                />
                <ConsoleClearableFilterSelect
                  icon={CircleCheck}
                  label="结果"
                  value={filters.result}
                  options={auditResultOptions}
                  clearLabel="清空结果筛选"
                  onClear={() => updateFilters({ result: "" })}
                  onValueChange={(result) => updateFilters({ result: result as AuditLogResult })}
                />
              </>
            }
          />

          {error && !snapshot ? (
            <ErrorMessage error={error} onRetry={() => void refetch()} />
          ) : !snapshot ? (
            <div className="h-96 animate-pulse rounded-xl bg-muted" />
          ) : snapshot.logs.length === 0 ? (
            <div className="rounded-xl bg-card p-10 shadow-edge">
              <EmptyState title="没有审计日志" description="换个筛选条件，或者等有人操作后再看。" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl bg-card shadow-edge">
              <DataTable
                className="rounded-none shadow-none"
                rows={snapshot.logs}
                columnDefs={columnDefs}
                getRowId={({ data }) => String(data.id)}
                selectedRowId={selectedLogId}
                onRowClicked={({ data }) => {
                  if (data) {
                    onSelectLog(String(data.id));
                  }
                }}
              />
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={snapshot.pagination.total}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </div>
      </Canvas>

      {selectedLogId ? (
        <SidePanel label="审计日志详情">
          <AuditLogDetailPanel
            key={selectedLogId}
            logId={selectedLogId}
            onClose={() => onSelectLog(null)}
          />
        </SidePanel>
      ) : null}
    </>
  );
}
