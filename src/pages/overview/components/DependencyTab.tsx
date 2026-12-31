import { ChevronRight, CircleCheck, History } from "lucide-react";

import { EnvironmentIconGlyph } from "@/components/common/EnvironmentIcon";
import { DependencyLine, ModuleIcon } from "@/components/common/ModuleTree";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ModuleRecord } from "@/types/modules";
import type { CellActions, CellKey, ModuleRow } from "../types";
import { bundledCommonNumber, releaseName } from "../utils";

type DependencyTabProps = {
  actions: CellActions;
  cellKey: CellKey;
  environments: RuntimeEnvironment[];
  rows: ModuleRow[];
};

/** Common 模块和依赖它的模块：每个模块打包时用的 Common 是不是线上这一个。 */
export function DependencyTab({ actions, cellKey, environments, rows }: DependencyTabProps) {
  const row = rows.find((item) => item.module.id === cellKey.moduleId);
  const common = row?.parent ?? row?.module;
  if (!row || !common) return null;
  const dependents = row.parent ? [row.module] : row.dependents;
  const environment = environments.find((item) => item.id === cellKey.environment);
  const live = actions.stateOf({ ...cellKey, moduleId: common.id }).full;

  const describe = (module: ModuleRecord) => {
    const { full } = actions.stateOf({ ...cellKey, moduleId: module.id });
    if (!full) return { chip: null, text: "还没有全量发布" };
    const bundled = bundledCommonNumber(full, common.id);
    if (!bundled) return { chip: null, text: "没有记录打包时的版本" };
    const text = `打包时用的是 ${common.name} 构建 ${bundled}`;
    const liveNumber = live?.release.buildNumber ?? 0;
    if (!liveNumber) return { chip: null, text };
    if (bundled === liveNumber) return { chip: { label: "同一版本", same: true }, text };
    return {
      chip: { label: bundled < liveNumber ? "用的是旧版" : "版本不同", same: false },
      text,
    };
  };

  return (
    <div className="flex flex-col gap-3">
      <Tabs
        onValueChange={(id) => actions.open({ ...cellKey, environment: id }, "dependency")}
        value={cellKey.environment}
      >
        <TabsList aria-label="环境" className="w-full">
          {environments.map((item) => (
            <TabsTrigger key={item.id} value={item.id}>
              <EnvironmentIconGlyph icon={item.icon} />
              {item.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="rounded-xl bg-background p-2">
        <ModuleLine
          isCurrent={common.id === cellKey.moduleId}
          module={common}
          text={
            live
              ? `线上是「${releaseName(live.release)}」，构建 ${live.release.buildNumber}`
              : "还没有全量发布"
          }
          onOpen={() => actions.open({ ...cellKey, moduleId: common.id }, "dependency")}
        />
        {dependents.map((module, index) => {
          const { chip, text } = describe(module);
          const ChipIcon = chip?.same ? CircleCheck : History;
          return (
            <div key={module.id} className="relative pl-9">
              <DependencyLine isLast={index === dependents.length - 1} left={21} />
              <ModuleLine
                isCurrent={module.id === cellKey.moduleId}
                module={module}
                text={text}
                onOpen={() => actions.open({ ...cellKey, moduleId: module.id }, "dependency")}
              >
                {chip ? (
                  <span className="inline-flex h-6.5 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-secondary px-2.5 font-medium text-xs">
                    <ChipIcon
                      aria-hidden="true"
                      className={chip.same ? "size-3.5 text-success" : "size-3.5"}
                    />
                    {chip.label}
                  </span>
                ) : null}
              </ModuleLine>
            </div>
          );
        })}
      </div>

      <p className="m-0 px-1 text-muted-foreground text-xs">
        {row.parent
          ? `${row.module.name} 打包和运行都要用到 ${common.name}。构建时会自动取${environment?.name ?? ""}线上的 ${common.name}，不用手动选。`
          : `这 ${dependents.length} 个模块打包和运行都要用到 ${common.name}。发布 ${common.name} 前会先检查它们是否兼容。显示“用的是旧版”的模块，重新构建后会换成新的 ${common.name}。`}
      </p>
    </div>
  );
}

function ModuleLine({
  children,
  isCurrent,
  module,
  onOpen,
  text,
}: {
  children?: React.ReactNode;
  isCurrent: boolean;
  module: ModuleRecord;
  text: string;
  onOpen: () => void;
}) {
  const content = (
    <>
      <ModuleIcon isCommon={module.kind === "Common"} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm">
          <span className="font-medium">{module.name}</span>
          <span className="ml-2 font-normal text-muted-foreground text-xs">
            {module.description}
          </span>
        </span>
        <span className="block truncate font-normal text-muted-foreground text-xs">{text}</span>
      </span>
      {children}
    </>
  );
  if (isCurrent) {
    return <div className="flex min-h-14 items-center gap-2.5 px-1.5">{content}</div>;
  }
  return (
    <Button
      className="h-auto min-h-14 w-full gap-2.5 whitespace-normal rounded-xl px-1.5 py-1"
      onClick={onOpen}
      type="button"
      variant="ghost"
    >
      {content}
      {children ? null : <ChevronRight className="text-muted-foreground" />}
    </Button>
  );
}
