import { Rocket, ScrollText, Users } from "lucide-react";
import type { KeyboardEvent } from "react";
import { StatusChip } from "@/components/common/StatusChip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ModuleRecord } from "@/types/modules";
import { relativeTime } from "@/utils";

import type { CellActions, CellKey, OverviewModel } from "../types";
import { buildName, cellId, findReleaseBlocker, quickReleaseBuild, releaseName } from "../utils";

export type RouteCardProps = {
  actions: CellActions;
  canRelease: boolean;
  cellKey: CellKey;
  environment: RuntimeEnvironment;
  model: OverviewModel;
  module: ModuleRecord;
  /** 手机上卡片里直接写模块名，电脑上模块名在左侧。 */
  showModule?: boolean;
  onKeyDown?: (event: KeyboardEvent) => void;
};

/** 一个模块在一个环境的线上版本。整张卡片点开是详情，发布、看日志和提测单可以直接点。 */
export function RouteCard({
  actions,
  canRelease,
  cellKey,
  environment,
  model,
  module,
  onKeyDown,
  showModule = false,
}: RouteCardProps) {
  const state = actions.stateOf(cellKey);
  const testPlanCount = actions.testPlansOf(cellKey).length;
  const { failed, full, percentage, running } = state;
  const next = canRelease ? quickReleaseBuild(state) : undefined;
  const shown = full ?? percentage;
  const blocker = !shown && next ? findReleaseBlocker(next, model) : null;

  const name = shown ? releaseName(shown.release) : "还没有发布";
  let detail = `${environment.name}环境`;
  if (shown) {
    detail = `${shown.release.operator}，${relativeTime(shown.release.createdAtRaw)}`;
  } else if (blocker?.kind === "common-missing") {
    detail = `要先发布 ${blocker.common.name}`;
  } else if (state.candidates[0]) {
    detail = `最新构建：${buildName(state.candidates[0])}`;
  }

  return (
    <article
      className={cn(
        "relative rounded-xl bg-background transition-shadow has-[[data-cell-id]:focus-visible]:ring-2 has-[[data-cell-id]:focus-visible]:ring-ring has-[[data-cell-id]:focus-visible]:ring-offset-2 lg:hover:ring-2 lg:hover:ring-foreground/30",
        percentage && "bg-route-percentage-soft",
        failed && "bg-destructive-soft",
      )}
    >
      <Button
        aria-label={`${module.name} ${environment.name}，${shown ? `线上是 ${name}` : "还没有发布"}，查看详情`}
        className={cn(
          "h-auto w-full flex-col items-stretch justify-start gap-0 whitespace-normal rounded-xl px-3.5 pt-3 pb-2.5 text-left after:absolute after:inset-0 after:rounded-xl hover:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0",
          testPlanCount > 0 && "pr-26",
        )}
        data-cell-id={cellId(cellKey)}
        onClick={() => actions.open(cellKey, "current")}
        onKeyDown={onKeyDown}
        type="button"
        variant="ghost"
      >
        {showModule ? (
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0 text-base">{module.name}</span>
            <span className="truncate font-normal text-muted-foreground text-xs">
              {module.description}
            </span>
          </span>
        ) : null}
        <span className={cn("block truncate text-sm", showModule && "font-normal")}>{name}</span>
        <span className="block truncate font-normal text-muted-foreground text-xs">{detail}</span>
      </Button>

      <div className="flex min-h-9.5 items-center gap-1.5 pr-3 pb-3 pl-3.5 max-lg:min-h-12 max-lg:pb-1.5">
        {failed ? (
          <StatusChip className="bg-background" kind="failed">
            构建失败
          </StatusChip>
        ) : null}
        {!failed && percentage ? (
          <StatusChip className="bg-background" kind="gray">
            灰度 {percentage.release.grayPercentage}%
          </StatusChip>
        ) : null}
        {!failed && !percentage ? (
          <StatusChip kind={full ? "ok" : "none"}>{full ? "全量" : "未发布"}</StatusChip>
        ) : null}
        {running[0] ? (
          <StatusChip kind="running">
            {running[0].status === "queued" ? "排队中" : "构建中"}
          </StatusChip>
        ) : null}
        {failed ? (
          <CardButton
            icon={ScrollText}
            label="查看日志"
            onClick={() => actions.openBuild(failed.id)}
          />
        ) : null}
        {!failed && next ? (
          <CardButton
            icon={Rocket}
            label="发布"
            onClick={() => actions.openRelease(cellKey, next.id)}
          />
        ) : null}
      </div>

      {testPlanCount > 0 ? (
        <Button
          aria-label={`${module.name} ${environment.name}有 ${testPlanCount} 张提测单`}
          className="absolute top-2.5 right-2.5 z-1 h-6.5 min-h-0 p-0 hover:bg-transparent max-lg:top-0.5 max-lg:right-1 max-lg:h-12 max-lg:px-1.5"
          onClick={() => actions.open(cellKey, "test-plans")}
          type="button"
          variant="ghost"
        >
          <span
            className={cn(
              "inline-flex h-6.5 items-center gap-1.5 rounded-full bg-secondary pr-2.5 pl-2 text-xs tabular-nums max-lg:h-7.5",
              (failed || percentage) && "bg-background",
            )}
          >
            <Users aria-hidden="true" className="size-3.5" />
            提测单 {testPlanCount}
          </span>
        </Button>
      ) : null}
    </article>
  );
}

/** 卡片右下角的操作。手机上可点区域是 44px，看起来仍是小按钮。 */
function CardButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Rocket;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      className="relative z-1 ml-auto h-6.5 bg-transparent p-0 hover:bg-transparent"
      onClick={onClick}
      type="button"
    >
      <span className="inline-flex h-6.5 items-center gap-1.5 rounded-full bg-primary pr-3 pl-2.5 text-primary-foreground text-xs max-lg:h-8 max-lg:text-sm">
        <Icon aria-hidden="true" className="size-3.5" />
        {label}
      </span>
    </Button>
  );
}
