import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { DetailList, ErrorMessage } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { auditLogDetailQueryKey, fetchAuditLog } from "../api";
import { describeAuditResource, formatAuditTime, getAuditActionLabel } from "../utils";

type AuditLogDetailPanelProps = {
  logId: string;
  onClose: () => void;
};

export function AuditLogDetailPanel({ logId, onClose }: AuditLogDetailPanelProps) {
  const { data: log, error } = useQuery({
    queryFn: () => fetchAuditLog(logId),
    queryKey: auditLogDetailQueryKey(logId),
  });

  const closeButton = (
    <Button aria-label="关闭详情" onClick={onClose} size="icon" type="button" variant="ghost">
      <X />
    </Button>
  );

  if (!log) {
    return (
      <div className="flex flex-col gap-4 px-6 py-5">
        <div className="flex items-center justify-between">
          <div className="h-6 w-32 animate-pulse rounded-md bg-muted" />
          {closeButton}
        </div>
        {error ? (
          <ErrorMessage error={error} />
        ) : (
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        )}
      </div>
    );
  }

  const params = Object.entries(log.params);

  return (
    <div className="flex flex-col gap-6 px-6 pt-5 pb-6">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 font-semibold text-foreground text-xl tracking-tight">
              {getAuditActionLabel(log.action)}
            </h2>
            {log.success ? (
              <Badge variant="success">成功</Badge>
            ) : (
              <Badge variant="destructive">失败 {log.status}</Badge>
            )}
          </div>
          <p className="m-0 mt-1.5 truncate text-muted-foreground text-sm">
            {log.actorName || log.actorUserId} · {formatAuditTime(log.createdAt)}
          </p>
        </div>
        {closeButton}
      </header>

      <DetailList
        items={[
          { label: "动作", value: log.action, mono: true },
          { label: "资源", value: describeAuditResource(log) },
          { label: "操作人", value: `${log.actorName} (${log.actorUserId})` },
          { label: "请求", value: `${log.method} ${log.path}`, mono: true, wide: true },
          { label: "路由", value: log.route || "-", mono: true, wide: true },
          ...params.map(([key, value]) => ({ label: `参数 ${key}`, mono: true, value })),
          { label: "状态码", value: String(log.status) },
          { label: "请求 ID", value: log.requestId || "-", mono: true },
          { label: "IP", value: log.ip || "-" },
          { label: "User-Agent", value: log.userAgent || "-", wide: true },
        ]}
      />

      <section className="flex flex-col gap-2">
        <h3 className="m-0 font-medium text-foreground text-sm">请求内容</h3>
        <p className="m-0 text-muted-foreground text-xs">
          密钥类字段已替换为 ******；空字符串表示提交时留空。
        </p>
        {log.request ? (
          <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-muted p-3 font-mono text-foreground text-xs leading-5">
            {JSON.stringify(log.request, null, 2)}
          </pre>
        ) : (
          <p className="m-0 text-muted-foreground text-sm">没有请求体</p>
        )}
      </section>
    </div>
  );
}
