import { FastForward, Pause, Play } from "lucide-react";

import { StatusChip } from "@/components/common/StatusChip";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTime } from "@/utils";

import { releaseRolloutReasonLabels, releaseRolloutStatusMeta } from "../constants";
import type { ReleaseRollout, ReleaseRolloutAction } from "../types";

/** 分阶段放量的进度和人工操作。 */
export function ReleaseRolloutCard({
  canEdit,
  error,
  isPending,
  onAction,
  rollout,
}: {
  canEdit: boolean;
  error: string;
  isPending: boolean;
  onAction: (action: ReleaseRolloutAction) => void;
  rollout: ReleaseRollout;
}) {
  const meta = releaseRolloutStatusMeta[rollout.status];
  const isLive = rollout.status === "running" || rollout.status === "waiting";
  const isPaused = rollout.status === "paused";
  const nextStep = rollout.steps[rollout.currentStep + 1];
  const reason = releaseRolloutReasonLabels[rollout.reason] ?? rollout.reason;
  const descriptions: Record<ReleaseRollout["status"], string> = {
    completed: "已走到最后一步。确认没问题后，点上方“转为全量”。",
    ended: "灰度已不再生效，计划结束。",
    paused: `${reason || "已暂停，灰度停在当前比例"}。`,
    running: `观察到 ${formatTime(rollout.nextStepAt)}，确认健康后自动进入下一步。`,
    waiting: `${reason}。每分钟重新检查，也可以手动进入下一步。`,
  };

  return (
    <SectionCard
      actions={
        <StatusChip className="bg-background" kind={meta.kind}>
          {meta.label}
        </StatusChip>
      }
      title="分阶段放量"
    >
      <ol className="m-0 grid list-none auto-cols-fr grid-flow-col gap-1.5 p-0">
        {rollout.steps.map((step, index) => {
          const isCurrent = index === rollout.currentStep;
          const isPast = index < rollout.currentStep;
          return (
            <li key={step} aria-current={isCurrent ? "step" : undefined}>
              <span
                className={cn(
                  "block h-1.5 rounded-full",
                  isCurrent || isPast ? "bg-route-percentage" : "bg-foreground/10",
                )}
              />
              <span
                className={cn(
                  "mt-1.5 block text-sm tabular-nums",
                  isCurrent ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {step}%{isCurrent ? <span className="sr-only">，当前</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="m-0 mt-2 text-sm">
        {descriptions[rollout.status]}每步至少观察 {rollout.intervalMinutes} 分钟。
      </p>
      {error ? (
        <Alert className="mt-3" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canEdit && (isLive || isPaused) ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {nextStep === undefined ? null : (
            <Button
              disabled={isPending}
              onClick={() => onAction("advance")}
              type="button"
              variant="outline"
            >
              <FastForward />
              进入下一步 {nextStep}%
            </Button>
          )}
          <Button
            disabled={isPending}
            onClick={() => onAction(isPaused ? "resume" : "pause")}
            type="button"
            variant="outline"
          >
            {isPaused ? <Play /> : <Pause />}
            {isPaused ? "继续放量" : "暂停放量"}
          </Button>
        </div>
      ) : null}
    </SectionCard>
  );
}
