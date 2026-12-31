import { Link } from "react-router";

import { Button } from "@/components/ui/button";

import type { useBuildOperations } from "../hooks";
import type { BuildReleaseState, BuildRunRecord } from "../types";
import { isLiveBuildStatus } from "../utils";

type BuildRowActionProps = {
  build: BuildRunRecord;
  operations: ReturnType<typeof useBuildOperations>;
  releaseState: BuildReleaseState;
};

/** 构建列表每行只放一个最可能要做的操作，其余操作在详情里。 */
export function BuildRowAction({ build, operations, releaseState }: BuildRowActionProps) {
  if (operations.canBuild(build) && isLiveBuildStatus(build.status)) {
    return (
      <Button onClick={() => operations.requestCancel(build)} type="button" variant="outline">
        取消
      </Button>
    );
  }
  if (operations.canBuild(build) && (build.status === "failed" || build.status === "canceled")) {
    return (
      <Button
        disabled={operations.retryingBuildId === build.id}
        onClick={() => operations.retry(build)}
        title="使用同一分支的最新提交"
        type="button"
        variant="outline"
      >
        重新构建
      </Button>
    );
  }
  if (operations.canPublish(build) && releaseState.kind === "release") {
    return (
      <Button onClick={() => operations.requestRelease(build)} type="button">
        发布
      </Button>
    );
  }
  if (operations.canPublish(build) && releaseState.kind === "rollback") {
    return (
      <Button onClick={() => operations.requestRelease(build)} type="button" variant="outline">
        回退到此
      </Button>
    );
  }
  return (
    <Button asChild variant="outline">
      <Link to={`/builds/${encodeURIComponent(build.id)}`}>详情</Link>
    </Button>
  );
}
