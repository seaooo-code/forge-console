import { useQuery } from "@tanstack/react-query";

import { Modal, ModalFooter, ModalHeader } from "@/components/common/Modal";
import { KeyValues } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { auditLogDetailQueryKey, fetchAuditLog } from "../api";
import { describeAuditResource, getAuditActionLabel } from "../utils";
import { AuditResultChip } from "./AuditResultChip";

/** 一条审计日志的详情：谁做了什么，以及当时提交的内容。 */
export function AuditLogDialog({ logId, onClose }: { logId: string; onClose: () => void }) {
  const { data: log, error } = useQuery({
    queryFn: () => fetchAuditLog(logId),
    queryKey: auditLogDetailQueryKey(logId),
  });

  return (
    <Modal
      className="flex max-h-[85dvh] max-w-xl flex-col"
      isOpen
      labelledBy="audit-log-title"
      onClose={onClose}
    >
      <ModalHeader
        title={log ? getAuditActionLabel(log.action) : "审计日志"}
        titleId="audit-log-title"
      />
      <div className="mt-4 grid min-h-0 gap-3 overflow-y-auto">
        {log ? (
          <>
            <KeyValues
              className="rounded-xl bg-card p-4"
              items={[
                {
                  label: "时间",
                  value: new Date(log.createdAt).toLocaleString("zh-CN", { hour12: false }),
                },
                { label: "操作人", value: log.actorName || log.actorUserId },
                { label: "对象", value: describeAuditResource(log) },
                { label: "结果", value: <AuditResultChip log={log} /> },
              ]}
            />
            <KeyValues
              className="rounded-xl bg-card p-4"
              items={[
                {
                  label: "请求",
                  value: (
                    <span className="font-mono text-xs">
                      {log.method} {log.path}
                    </span>
                  ),
                },
                { label: "返回", value: `HTTP ${log.status}` },
                {
                  label: "请求 ID",
                  value: <span className="font-mono text-xs">{log.requestId}</span>,
                },
                { label: "IP", value: log.ip },
                { label: "浏览器", value: log.userAgent },
              ]}
            />
            <section className="rounded-xl bg-card p-4">
              <h3 className="m-0 font-semibold text-sm">提交的内容</h3>
              {log.request ? (
                <>
                  <p className="m-0 mt-0.5 text-muted-foreground text-xs">密钥已经替换成 ******</p>
                  <pre className="m-0 mt-2 whitespace-pre-wrap break-all font-mono text-xs leading-5">
                    {JSON.stringify(log.request, null, 2)}
                  </pre>
                </>
              ) : (
                <p className="m-0 mt-0.5 text-muted-foreground text-sm">没有</p>
              )}
            </section>
          </>
        ) : error ? (
          <Alert variant="danger">{error.message}</Alert>
        ) : (
          <div className="h-80 animate-pulse rounded-xl bg-card" />
        )}
      </div>
      <ModalFooter>
        <Button onClick={onClose} type="button">
          关闭
        </Button>
      </ModalFooter>
    </Modal>
  );
}
