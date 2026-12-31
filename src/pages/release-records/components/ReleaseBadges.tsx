import { StatusChip } from "@/components/common/StatusChip";

import { releaseHealthStatusMeta, releaseRecordStatusLabels } from "../constants";
import type { ReleasePointerRecord } from "../types";

/** 发布状态；生效中但健康判定异常时直接显示异常。 */
export function ReleaseStatusBadge({
  className,
  release,
}: {
  className?: string;
  release: Pick<ReleasePointerRecord, "healthStatus" | "releaseType" | "status">;
}) {
  if (release.status !== "active") {
    return (
      <span className="text-muted-foreground text-sm">
        {releaseRecordStatusLabels[release.status]}
      </span>
    );
  }
  if (release.healthStatus === "unhealthy") {
    return (
      <StatusChip className={className} kind="failed">
        {releaseHealthStatusMeta.unhealthy.label}
      </StatusChip>
    );
  }
  return (
    <StatusChip className={className} kind={release.releaseType === "gray" ? "gray" : "ok"}>
      {release.releaseType === "gray" ? "灰度中" : releaseRecordStatusLabels.active}
    </StatusChip>
  );
}
