import { Link } from "react-router";

import { DependencyLine, ModuleIcon } from "@/components/common/ModuleTree";
import { SectionCard } from "@/components/layout";
import { cn } from "@/lib/utils";

import type { ModuleRecord } from "../types";

/** 依赖关系：通用模块在上，用连线接到依赖它的模块。 */
export function ModuleDependencyCard({
  common,
  dependents,
  module,
}: {
  common: ModuleRecord | undefined;
  dependents: ModuleRecord[];
  module: ModuleRecord;
}) {
  const isCommon = module.kind === "Common";
  if (!common || (isCommon && !dependents.length)) {
    return (
      <SectionCard title="依赖关系">
        <p className="m-0 text-muted-foreground text-sm">
          {isCommon ? "还没有模块依赖它。" : "它不依赖其他模块。"}
        </p>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="依赖关系">
      <ModuleLine isCurrent={isCommon} module={common} />
      {dependents.map((item, index) => (
        <div className="relative pl-9" key={item.id}>
          <DependencyLine isLast={index === dependents.length - 1} left={21} />
          <ModuleLine isCurrent={item.id === module.id} module={item} />
        </div>
      ))}
      <p className="m-0 mt-3 text-muted-foreground text-sm">
        {isCommon
          ? `这 ${dependents.length} 个模块打包和运行都要用到它。发布前会先检查它们是否兼容。`
          : `打包时自动使用同环境线上的 ${common.name}，不用手动选。`}
      </p>
    </SectionCard>
  );
}

function ModuleLine({ isCurrent, module }: { isCurrent: boolean; module: ModuleRecord }) {
  const content = (
    <>
      <ModuleIcon isCommon={module.kind === "Common"} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block truncate font-medium">
          {module.name}
          {isCurrent ? <span className="font-normal text-muted-foreground">，当前模块</span> : ""}
        </span>
        <span className="block truncate text-muted-foreground text-xs">
          {module.description || "没有描述"}
        </span>
      </span>
    </>
  );
  const className = "flex min-h-13 items-center gap-3 rounded-lg px-1.5 py-1.5 text-sm";
  return isCurrent ? (
    <div className={className}>{content}</div>
  ) : (
    <Link
      className={cn(
        className,
        "outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring",
      )}
      to={`/modules/${encodeURIComponent(module.id)}`}
    >
      {content}
    </Link>
  );
}
