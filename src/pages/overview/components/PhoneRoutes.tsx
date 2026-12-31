import { ChevronRight } from "lucide-react";
import { DependencyLine } from "@/components/common/ModuleTree";
import { Button } from "@/components/ui/button";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { CellActions, ModuleRow, OverviewModel } from "../types";
import { RouteCard } from "./RouteCard";

type PhoneRoutesProps = {
  actions: CellActions;
  canRelease: boolean;
  environment: RuntimeEnvironment;
  model: OverviewModel;
  rows: ModuleRow[];
  runtimeVersion: string;
};

/** 手机上的线上现状：一次看一个环境，依赖 Common 的模块缩进显示在它下面。 */
export function PhoneRoutes({
  actions,
  canRelease,
  environment,
  model,
  rows,
  runtimeVersion,
}: PhoneRoutesProps) {
  return (
    <div className="rounded-[22px] bg-env-soft p-2.5" data-env-tone={environment.tone}>
      <p className="m-0 px-2 pb-2.5 font-medium text-env text-xs">
        {environment.name}环境{environment.description ? `，${environment.description}` : ""}
      </p>
      <div className="flex flex-col">
        {rows.map((row) => {
          const key = {
            environment: environment.id,
            moduleId: row.module.id,
            runtimeVersion,
          };
          const card = (
            <RouteCard
              actions={actions}
              canRelease={canRelease}
              cellKey={key}
              environment={environment}
              model={model}
              module={row.module}
              showModule
            />
          );
          if (row.parent) {
            return (
              <div key={row.module.id} className="relative pb-2.5 pl-6 last:pb-0">
                <DependencyLine isLast={row.isLastDependent} left={11} />
                {card}
              </div>
            );
          }
          return (
            <div key={row.module.id} className="pb-2.5 last:pb-0">
              {card}
              {row.dependents.length ? (
                <div className="relative -mb-2.5 pl-6">
                  <i
                    aria-hidden="true"
                    className="absolute inset-y-0 left-[11px] w-0.5 bg-route-full-bar"
                  />
                  <Button
                    className="gap-0.5 px-1 text-xs"
                    onClick={() => actions.open(key, "dependency")}
                    type="button"
                    variant="ghost"
                  >
                    下面 {row.dependents.length} 个模块依赖 {row.module.name}
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
