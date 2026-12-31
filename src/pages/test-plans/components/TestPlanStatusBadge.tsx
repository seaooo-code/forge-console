import { StatusChip } from "@/components/common/StatusChip";

import type { TestPlanRecord } from "../api";
import { testPlanStatusLabels } from "../constants";

export function TestPlanStatusBadge({
  className,
  status,
}: {
  className?: string;
  status: TestPlanRecord["status"];
}) {
  return (
    <StatusChip className={className} kind={status === "open" ? "ok" : "none"}>
      {testPlanStatusLabels[status]}
    </StatusChip>
  );
}
