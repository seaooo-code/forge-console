import { ArrowRight, Rocket, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ModuleRecord } from "@/types/modules";

import type { CellActions, CellKey, ReleaseBlocker } from "../types";
import { releaseName } from "../utils";

type ReleaseBlockedNoticeProps = {
  actions?: CellActions;
  blocker: ReleaseBlocker;
  cellKey: CellKey;
  environment: RuntimeEnvironment;
  module: ModuleRecord;
};

/** 说明这个构建为什么现在不能发布，并给出下一步。 */
export function ReleaseBlockedNotice({
  actions,
  blocker,
  cellKey,
  environment,
  module,
}: ReleaseBlockedNoticeProps) {
  let text = "";
  if (blocker.kind === "common-missing") {
    text = `${environment.name}还没有发布 ${blocker.common.name}，${module.name} 要靠它才能运行。先发布 ${blocker.common.name}。`;
  } else if (blocker.kind === "common-outdated") {
    text = `这个版本需要更新的 ${blocker.common.name}，${environment.name}线上的「${releaseName(blocker.release)}」还不够。${blocker.fix ? "" : `现在也没有够新的 ${blocker.common.name} 构建，要先构建一个。`}`;
    if (blocker.fix) {
      text += `先把 ${blocker.common.name} 全量发布到${environment.name}，再发布 ${module.name}。`;
    }
  } else {
    text = `${blocker.feature.name} 线上的「${releaseName(blocker.release)}」需要更新的 ${module.name}，换成这个版本会让它不能用。`;
  }
  const common = blocker.kind === "feature-needs-newer" ? null : blocker.common;
  const fix = blocker.kind === "common-outdated" ? blocker.fix : null;

  return (
    <section className="rounded-xl bg-route-percentage-soft px-4 py-3">
      <h3 className="m-0 flex items-center gap-2 font-semibold text-sm">
        <TriangleAlert aria-hidden="true" className="size-4.5 text-route-percentage" />
        现在还不能发布
      </h3>
      <p className="m-0 mt-1 text-sm">{text}</p>
      {common && actions ? (
        <Button
          className="mt-3 w-full"
          onClick={() => {
            const key = { ...cellKey, moduleId: common.id };
            if (fix) actions.openRelease(key, fix.id);
            else actions.open(key, "current");
          }}
          type="button"
        >
          {fix ? <Rocket /> : <ArrowRight />}
          {fix ? `去发布 ${common.name}` : `去看 ${common.name}`}
        </Button>
      ) : null}
    </section>
  );
}
