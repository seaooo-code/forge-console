import { AppWindow, Blocks, ChevronRight, Package, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { type OnlineReleaseCommit, ReleaseCommitDiff } from "@/components/common/ReleaseCommitDiff";
import { RecordTile } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { TestPlanItemRecord } from "../api";
import { testPlanItemModeLabels } from "../constants";

type TestPlanItemRowProps = {
  canBuild: boolean;
  description: string;
  /** 提测单进行中时才能修改。 */
  isEditable: boolean;
  isBuilding: boolean;
  isPending: boolean;
  item: TestPlanItemRecord;
  /** 本次打开页面后为它发起的构建。 */
  launchedBuildId: string | undefined;
  online: OnlineReleaseCommit | undefined;
  onBuild: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

/** 提测单里的一个模块：用哪个分支的哪次构建，还没有构建时可以直接开始。 */
export function TestPlanItemRow({
  canBuild,
  description,
  isEditable,
  isBuilding,
  isPending,
  item,
  launchedBuildId,
  online,
  onBuild,
  onEdit,
  onRemove,
}: TestPlanItemRowProps) {
  // 展开时才请求提交对比接口。
  const [isDiffOpen, setIsDiffOpen] = useState(false);
  const isReady = Boolean(item.buildRecordId);

  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
          <RecordTile className="bg-background lg:size-10">
            {item.moduleKind === "Common" ? <Blocks /> : <AppWindow />}
          </RecordTile>
          <div className="min-w-0 text-sm">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="truncate font-semibold">{item.moduleName}</span>
              <span className="truncate text-muted-foreground text-xs">{description}</span>
            </div>
            <p className="m-0 break-words">
              {isReady
                ? item.commitTitle || `构建 ${item.buildNumber}`
                : launchedBuildId
                  ? "正在构建，成功后自动用上"
                  : "还没有成功的构建，名单里的人先拿正常版本"}
            </p>
            <p className="m-0 text-muted-foreground [overflow-wrap:anywhere]">
              {item.branch}
              {isReady ? (
                <>
                  ，
                  <Link
                    className="underline decoration-foreground/30 underline-offset-4 hover:decoration-current"
                    to={`/builds/${encodeURIComponent(item.buildRecordId)}`}
                  >
                    构建 {item.buildNumber}
                  </Link>
                  ，{testPlanItemModeLabels[item.mode]}
                </>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 max-lg:w-full max-lg:pl-15">
          {isReady ? (
            <Button
              aria-expanded={isDiffOpen}
              className="max-lg:-ml-3 px-3 max-lg:mr-auto"
              onClick={() => setIsDiffOpen((current) => !current)}
              type="button"
              variant="ghost"
            >
              <ChevronRight className={cn("transition-transform", isDiffOpen && "rotate-90")} />
              和线上的差异
            </Button>
          ) : launchedBuildId ? (
            <Button asChild className="max-lg:mr-auto" variant="outline">
              <Link to={`/builds/${encodeURIComponent(launchedBuildId)}`}>查看构建</Link>
            </Button>
          ) : isEditable && canBuild ? (
            <Button className="max-lg:mr-auto" loading={isBuilding} onClick={onBuild} type="button">
              {isBuilding ? null : <Package />}
              现在构建
            </Button>
          ) : null}
          {isEditable ? (
            <>
              <Button
                aria-label={`修改 ${item.moduleName}`}
                onClick={onEdit}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Pencil />
              </Button>
              <Button
                aria-label={`移除 ${item.moduleName}`}
                disabled={isPending}
                onClick={onRemove}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 />
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {isDiffOpen ? (
        <div className="mt-2 rounded-2xl bg-background p-4">
          <ReleaseCommitDiff
            branch={item.branch}
            buildId={item.buildRecordId}
            commitSha={item.commitSha}
            moduleId={item.moduleId}
            online={online}
            targetLabel="提测构建"
          />
        </div>
      ) : null}
    </li>
  );
}
