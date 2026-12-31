import { ChevronRight } from "lucide-react";
import type { KeyboardEvent } from "react";

import { EnvironmentIconTile } from "@/components/common/EnvironmentIcon";
import { DependencyLine, ModuleIcon } from "@/components/common/ModuleTree";
import { Button } from "@/components/ui/button";
import type { CellActions, CellKey, ModuleRow, OverviewModel } from "../types";
import { cellId, defaultEnvironment } from "../utils";
import { RouteCard } from "./RouteCard";

type RouteMatrixProps = {
  actions: CellActions;
  canReleaseTo: (environmentId: string) => boolean;
  model: OverviewModel;
  rows: ModuleRow[];
  runtimeVersion: string;
};

const arrowMoves: Record<string, [number, number]> = {
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
};

/** 电脑上的线上现状：左侧是模块和依赖关系，每个环境一整块底色，方向键在格子间移动。 */
export function RouteMatrix({
  actions,
  canReleaseTo,
  model,
  rows,
  runtimeVersion,
}: RouteMatrixProps) {
  const { environments } = model;
  const keyOf = (row: number, column: number): CellKey => ({
    environment: environments[column].id,
    moduleId: rows[row].module.id,
    runtimeVersion,
  });

  const moveFocus = (event: KeyboardEvent, row: number, column: number) => {
    const move = arrowMoves[event.key];
    if (!move) return;
    event.preventDefault();
    const nextRow = Math.min(rows.length - 1, Math.max(0, row + move[0]));
    const nextColumn = Math.min(environments.length - 1, Math.max(0, column + move[1]));
    document
      .querySelector<HTMLElement>(
        `[data-cell-id="${CSS.escape(cellId(keyOf(nextRow, nextColumn)))}"]`,
      )
      ?.focus();
  };

  return (
    // 留出 4px，格子的焦点和悬停描边不会被滚动容器裁掉。
    <div className="-m-1 overflow-x-auto p-1">
      <div
        className="grid gap-x-3"
        style={{
          gridTemplateColumns: `184px repeat(${environments.length}, minmax(210px, 1fr))`,
          minWidth: 184 + environments.length * 222,
        }}
      >
        {environments.map((environment, column) => (
          <div
            key={environment.id}
            aria-hidden="true"
            className="rounded-[22px] bg-env-soft"
            data-env-tone={environment.tone}
            style={{ gridColumn: column + 2, gridRow: `1 / ${rows.length + 2}` }}
          />
        ))}
        {environments.map((environment, column) => (
          <div
            key={environment.id}
            className="flex min-w-0 items-center gap-2.5 px-3.5 pt-3 pb-2.5"
            style={{ gridColumn: column + 2, gridRow: 1 }}
          >
            <EnvironmentIconTile icon={environment.icon} tone={environment.tone} />
            <div className="min-w-0">
              <h2 className="m-0 truncate font-semibold text-base leading-snug">
                {environment.name}
              </h2>
              <p className="m-0 truncate text-muted-foreground text-xs">
                {environment.description || environment.id}
              </p>
            </div>
          </div>
        ))}
        {rows.map((row, rowIndex) => (
          <ModuleHeading
            key={row.module.id}
            row={row}
            rowIndex={rowIndex}
            onOpenDependents={() =>
              actions.open(
                {
                  environment: defaultEnvironment(environments)?.id ?? "",
                  moduleId: row.module.id,
                  runtimeVersion,
                },
                "dependency",
              )
            }
          />
        ))}
        {rows.flatMap((row, rowIndex) =>
          environments.map((environment, column) => (
            <div
              key={`${row.module.id}-${environment.id}`}
              className="min-w-0 px-2 pb-2"
              style={{ gridColumn: column + 2, gridRow: rowIndex + 2 }}
            >
              <RouteCard
                actions={actions}
                canRelease={canReleaseTo(environment.id)}
                cellKey={keyOf(rowIndex, column)}
                environment={environment}
                model={model}
                module={row.module}
                onKeyDown={(event) => moveFocus(event, rowIndex, column)}
              />
            </div>
          )),
        )}
      </div>
    </div>
  );
}

function ModuleHeading({
  onOpenDependents,
  row,
  rowIndex,
}: {
  onOpenDependents: () => void;
  row: ModuleRow;
  rowIndex: number;
}) {
  const { dependents, isLastDependent, module, parent } = row;
  const position = { gridColumn: 1, gridRow: rowIndex + 2 };

  if (module.kind === "Common") {
    return (
      <div className="relative flex min-w-0 items-start gap-2.5 pt-3 pb-2" style={position}>
        {dependents.length ? (
          <i
            aria-hidden="true"
            className="absolute top-12 bottom-0 left-[15px] w-0.5 bg-route-full-bar"
          />
        ) : null}
        <ModuleIcon isCommon />
        <div className="min-w-0">
          <ModuleText description={module.description} name={module.name} />
          {dependents.length ? (
            <Button
              className="-ml-2 h-7 gap-0.5 px-2 text-xs"
              onClick={onOpenDependents}
              type="button"
              variant="ghost"
            >
              {dependents.length} 个模块依赖它
              <ChevronRight className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex min-w-0 items-center gap-2.5 pb-2 data-[child=true]:pl-9"
      data-child={Boolean(parent)}
      style={position}
    >
      {parent ? <DependencyLine isLast={isLastDependent} left={15} /> : null}
      <ModuleIcon isCommon={false} />
      <ModuleText description={module.description} name={module.name} />
    </div>
  );
}

function ModuleText({ description, name }: { description: string; name: string }) {
  return (
    <div className="min-w-0">
      <h3 className="m-0 truncate font-medium text-sm" title={name}>
        {name}
      </h3>
      {description ? (
        <p className="m-0 line-clamp-2 text-muted-foreground text-xs leading-snug">{description}</p>
      ) : null}
    </div>
  );
}
