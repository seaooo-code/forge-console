import { StatusChip } from "@/components/common/StatusChip";
import { ErrorMessage, KeyValues, SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";

import { releaseHealthStatusMeta } from "../constants";
import type { ReleaseHealth } from "../types";
import { formatPercent } from "../utils";

/** 按客户端启动上报算出的发布健康。 */
export function ReleaseHealthCard({
  error,
  health,
}: {
  error: Error | null;
  health?: ReleaseHealth;
}) {
  const users = health ? health.launchedUsers + health.failedUsers : 0;

  return (
    <SectionCard
      actions={
        health ? (
          <StatusChip className="bg-background" kind={releaseHealthStatusMeta[health.status].kind}>
            {releaseHealthStatusMeta[health.status].label}
          </StatusChip>
        ) : null
      }
      title="发布健康"
    >
      {error ? (
        <ErrorMessage error={error} />
      ) : !health ? (
        <div className="h-16 animate-pulse rounded-lg bg-background" />
      ) : health.status === "no_reports" ? (
        <p className="m-0 text-sm">
          还没有收到 App 的启动上报，无法判断是否健康
          {health.policyEnabled ? "，也不会自动停用" : ""}。需要 App 接入启动结果上报。
        </p>
      ) : (
        <div className="grid gap-3">
          <KeyValues
            items={[
              {
                label: "启动失败率",
                value: `${formatPercent(health.failureRate)}，${health.failedUsers} / ${users} 人`,
              },
              {
                label: "线上全量",
                value:
                  health.baselineFailureRate === null
                    ? "没有可以对比的全量"
                    : formatPercent(health.baselineFailureRate),
              },
              {
                label: "异常标准",
                value: `失败率超过 ${formatPercent(health.policy.maxFailureRate)}，并且比全量高 ${formatPercent(health.policy.minDelta)}`,
              },
              {
                label: "其他失败",
                value: `校验 ${health.verifyFailedUsers} 人，下载 ${health.downloadFailedUsers} 人`,
              },
            ]}
          />
          {health.verifyFailedUsers > 0 ? (
            <Alert variant="warning">
              有用户校验失败：包可能被篡改，或者 App 内置的公钥和签名密钥不一致。
            </Alert>
          ) : null}
          <p className="m-0 text-muted-foreground text-xs">
            统计最近 {health.policy.windowMinutes} 分钟
            {health.status === "insufficient_data"
              ? `，至少 ${health.policy.minUsers} 人上报才能判断`
              : ""}
            {health.policyEnabled ? "。" : "。这个环境没有开启健康策略，不会自动停用。"}
          </p>
        </div>
      )}
    </SectionCard>
  );
}
