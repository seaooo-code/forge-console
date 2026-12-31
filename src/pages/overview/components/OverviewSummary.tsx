import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import type { CodeSourceConnection } from "@/pages/code-sources";
import type { CellActions, CellKey, ModuleRow, OverviewModel, RuntimeGroup } from "../types";
import { cellId, expiresInLabel, expiringConnections } from "../utils";

type OverviewSummaryProps = {
  actions: CellActions;
  connections: CodeSourceConnection[];
  groups: RuntimeGroup[];
  model: OverviewModel;
  rows: ModuleRow[];
};

const linkClass =
  "inline h-auto min-h-0 whitespace-normal rounded-sm p-0 text-left font-medium text-muted-foreground text-sm underline decoration-foreground/30 underline-offset-4 hover:text-foreground max-lg:py-1.5";

/** 标题下的一句话：哪里失败、哪里在灰度、哪个凭证快过期。每一处都能点过去。 */
export function OverviewSummary({
  actions,
  connections,
  groups,
  model,
  rows,
}: OverviewSummaryProps) {
  const failed: ReactNode[] = [];
  const rolling: ReactNode[] = [];
  for (const group of groups) {
    for (const { module } of rows) {
      for (const environment of model.environments) {
        const key: CellKey = {
          environment: environment.id,
          moduleId: module.id,
          runtimeVersion: group.runtimeVersion,
        };
        const state = actions.stateOf(key);
        const { failed: failedBuild, percentage } = state;
        if (failedBuild) {
          failed.push(
            <Button
              key={`failed-${cellId(key)}`}
              className={linkClass}
              onClick={() => actions.openBuild(failedBuild.id)}
              type="button"
              variant="link"
            >
              {module.name} 在{environment.name}构建失败
            </Button>,
          );
        }
        if (percentage) {
          rolling.push(
            <Button
              key={`rolling-${cellId(key)}`}
              className={linkClass}
              onClick={() => actions.open(key, "current")}
              type="button"
              variant="link"
            >
              {module.name} 在{environment.name}灰度到 {percentage.release.grayPercentage}%
            </Button>,
          );
        }
      }
    }
  }
  const credentials = expiringConnections(connections).map((connection) => (
    <Link key={connection.id} className={linkClass} to="/code-sources">
      代码源「{connection.name}」的凭证 {expiresInLabel(connection.credentialExpiresAt ?? "")}
    </Link>
  ));
  const parts = [...failed, ...rolling, ...credentials];

  if (parts.length === 0) {
    return <>各环境都在正常运行，没有要处理的事</>;
  }
  return (
    <>
      {parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 只是给逗号和链接配对，顺序由上面的数据决定
        <Fragment key={index}>
          {index ? "，" : ""}
          {part}
        </Fragment>
      ))}
    </>
  );
}
