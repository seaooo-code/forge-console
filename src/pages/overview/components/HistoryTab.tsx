import { Undo2 } from "lucide-react";
import { useState } from "react";
import { CommitComparison } from "@/components/common/CommitComparison";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { BuildRunRecord } from "@/types/builds";
import type { ModuleRecord } from "@/types/modules";
import { relativeTime } from "@/utils";

import { useReleaseBuild } from "../hooks";
import type { CellState, OverviewModel } from "../types";
import { buildName, findReleaseBlocker } from "../utils";
import { ReleaseBlockedNotice } from "./ReleaseBlockedNotice";
import { VersionRow } from "./VersionRow";

type HistoryTabProps = {
  canRelease: boolean;
  environment: RuntimeEnvironment;
  model: OverviewModel;
  module: ModuleRecord;
  state: CellState;
  onNotice: (text: string) => void;
};

/** 比线上旧的构建，可以回退过去。回退就是把旧构建重新发一次全量。 */
export function HistoryTab({
  canRelease,
  environment,
  model,
  module,
  onNotice,
  state,
}: HistoryTabProps) {
  const releaseBuild = useReleaseBuild();
  const [target, setTarget] = useState<BuildRunRecord | null>(null);
  const [shownCount, setShownCount] = useState(8);
  const { full, older, percentage } = state;

  if (!full || older.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 px-3 py-9 text-center">
        <h3 className="m-0 font-semibold text-base">没有更早的版本</h3>
        <p className="m-0 max-w-xs text-balance text-muted-foreground text-sm">
          发布过新版本之后，才有可以回退的版本。
        </p>
      </div>
    );
  }

  const blocker = target ? findReleaseBlocker(target, model) : null;
  const close = () => {
    releaseBuild.reset();
    setTarget(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl bg-background px-4 py-2">
        {older.slice(0, shownCount).map((build) => (
          <VersionRow
            key={build.id}
            meta={`构建 ${build.number}，${build.branch}，${relativeTime(build.createdAtRaw)}`}
            name={buildName(build)}
          >
            {canRelease ? (
              <Button onClick={() => setTarget(build)} size="sm" type="button" variant="secondary">
                <Undo2 />
                回退
              </Button>
            ) : null}
          </VersionRow>
        ))}
        {older.length > shownCount ? (
          <Button
            className="mt-1 w-full"
            onClick={() => setShownCount(shownCount + 8)}
            size="sm"
            type="button"
            variant="ghost"
          >
            再显示一些，还有 {older.length - shownCount} 个
          </Button>
        ) : null}
      </div>
      <p className="m-0 px-1 text-muted-foreground text-xs">
        回退会让全部用户换回旧版本，确认前会列出撤下的提交。
      </p>

      {target ? (
        <ConfirmDialog
          confirmLabel="回退"
          description={`${environment.name}环境的全部用户会换回「${buildName(target)}」。${percentage ? "正在进行的灰度会同时结束。" : ""}`}
          isConfirmDisabled={Boolean(blocker)}
          isOpen
          isPending={releaseBuild.isPending}
          title={`把 ${module.name} 回退到构建 ${target.number}？`}
          tone="danger"
          onCancel={close}
          onConfirm={() =>
            releaseBuild.mutate(
              {
                buildId: target.id,
                form: { grayPercentage: 0, kind: "full", updateMode: "" },
              },
              {
                onSuccess: () => {
                  close();
                  onNotice(`${module.name} 在${environment.name}已回退到构建 ${target.number}`);
                },
              },
            )
          }
        >
          <div className="flex flex-col gap-3 pt-2 text-left">
            {blocker ? (
              <ReleaseBlockedNotice
                blocker={blocker}
                cellKey={{
                  environment: environment.id,
                  moduleId: module.id,
                  runtimeVersion: target.runtimeVersion,
                }}
                environment={environment}
                module={module}
              />
            ) : null}
            <CommitComparison
              className="rounded-xl bg-card px-4 py-3"
              from={full.release.commit.sha}
              fromLabel="现在线上"
              moduleId={module.id}
              to={target.commitSha}
              toLabel="这个构建"
            />
            {releaseBuild.error ? (
              <Alert variant="danger">{releaseBuild.error.message}</Alert>
            ) : null}
          </div>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
