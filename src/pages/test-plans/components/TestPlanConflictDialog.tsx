import { ConfirmDialog } from "@/components/common/ConfirmDialog";

import type { TestPlanMemberConflict } from "../api";

type TestPlanConflictDialogProps = {
  conflicts: TestPlanMemberConflict[] | null;
  isPending: boolean;
  moduleNames: Record<string, string>;
  onCancel: () => void;
  onConfirm: () => void;
};

/** 成员冲突确认：同一 userId 在同一模块上只能属于一张进行中的提测单，确认后从对方提测单移出。 */
export function TestPlanConflictDialog({
  conflicts,
  isPending,
  moduleNames,
  onCancel,
  onConfirm,
}: TestPlanConflictDialogProps) {
  return (
    <ConfirmDialog
      confirmLabel="移出并继续"
      description="同一个账号在同一个模块只能属于一张提测单。继续后，这些账号会从原来的提测单移出，那张单里的其他人不受影响。"
      isOpen={Boolean(conflicts)}
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      title="这些账号正在别的提测单里"
    >
      <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {(conflicts ?? []).map((conflict) => (
          <li
            key={`${conflict.userId}-${conflict.testPlan.id}`}
            className="rounded-xl bg-secondary px-4 py-2.5 text-sm"
          >
            <span className="font-medium tabular-nums">{conflict.userId}</span>
            <span className="text-muted-foreground"> 从 </span>
            <span className="font-medium">「{conflict.testPlan.name}」</span>
            <span className="text-muted-foreground"> 移出，都在测 </span>
            {conflict.moduleIds.map((id) => moduleNames[id] ?? id).join("、")}
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
