import { StatusChip } from "@/components/common/StatusChip";

import { buildStatusChipKinds, buildStatusLabels } from "../constants";
import type { BuildRunStatus } from "../types";

export function BuildStatusBadge({
  className,
  status,
}: {
  className?: string;
  status: BuildRunStatus;
}) {
  return (
    <StatusChip className={className} kind={buildStatusChipKinds[status]}>
      {buildStatusLabels[status]}
    </StatusChip>
  );
}
