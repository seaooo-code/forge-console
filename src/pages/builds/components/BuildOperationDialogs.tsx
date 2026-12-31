import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Alert } from "@/components/ui/alert";

import type { useBuildOperations, useBuildReleaseStates } from "../hooks";
import { BuildReleaseDialog } from "./BuildReleaseDialog";

type BuildOperationDialogsProps = {
  getActiveFull: ReturnType<typeof useBuildReleaseStates>["getActiveFull"];
  operations: ReturnType<typeof useBuildOperations>;
};

/** 取消构建的确认框和发布弹窗，构建列表和构建详情共用。 */
export function BuildOperationDialogs({ getActiveFull, operations }: BuildOperationDialogsProps) {
  const { cancelMutation, cancelTarget, releaseMutation, releaseTarget } = operations;

  return (
    <>
      <ConfirmDialog
        cancelLabel="继续构建"
        confirmLabel="取消构建"
        description={
          cancelTarget?.status === "running"
            ? "约 10 秒内停止，不会留下产物。线上版本不受影响，之后可以重新构建。"
            : "它还没开始执行。线上版本不受影响，之后可以重新构建。"
        }
        isOpen={cancelTarget !== null}
        isPending={cancelMutation.isPending}
        onCancel={operations.closeCancel}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget)}
        title={`取消 ${cancelTarget?.module ?? ""} 的构建 ${cancelTarget?.number ?? ""}？`}
        tone="danger"
      >
        {cancelMutation.error ? (
          <Alert variant="danger">{cancelMutation.error.message}</Alert>
        ) : null}
      </ConfirmDialog>
      {releaseTarget ? (
        <BuildReleaseDialog
          key={releaseTarget.id}
          build={releaseTarget}
          getActiveFullRelease={(channel) => getActiveFull(releaseTarget, channel)}
          isSubmitting={releaseMutation.isPending}
          onClose={operations.closeRelease}
          onSubmit={(form) => releaseMutation.mutate({ build: releaseTarget, form })}
          submitError={releaseMutation.error?.message ?? ""}
        />
      ) : null}
    </>
  );
}
