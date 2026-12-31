import { type ReactNode, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { Modal, ModalFooter, ModalHeader } from "./Modal";

type DeleteDialogProps = {
  /** 不能删除的原因；有值时只说明原因，不提供删除按钮。 */
  blockedReason?: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  /** 删除后会怎样。 */
  description: string;
  name?: string;
  onClose: () => void;
  /** 抛错时错误显示在弹窗里；成功后由调用方关闭弹窗。 */
  onConfirm: () => Promise<unknown>;
  /** 默认是“删除 X？”。 */
  title?: string;
  /** 不是破坏性操作时传 default，确认按钮用黑色。 */
  tone?: "danger" | "default";
};

/** 删除确认：写清影响；还有内容在用、不能删除时直接说明原因。 */
export function DeleteDialog({
  blockedReason,
  children,
  confirmLabel = "删除",
  description,
  name = "",
  onClose,
  onConfirm,
  title = `${confirmLabel} ${name}？`,
  tone = "danger",
}: DeleteDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <Modal
      describedBy="delete-dialog-description"
      isOpen
      labelledBy="delete-dialog-title"
      onClose={isPending ? undefined : onClose}
    >
      <ModalHeader
        description={blockedReason ? undefined : description}
        descriptionId="delete-dialog-description"
        title={blockedReason ? `现在不能${confirmLabel} ${name}` : title}
        titleId="delete-dialog-title"
      >
        {blockedReason ? (
          <div className="text-muted-foreground text-sm leading-6" id="delete-dialog-description">
            {blockedReason}
          </div>
        ) : null}
      </ModalHeader>
      {blockedReason ? null : children}
      {error ? (
        <Alert className="mt-4" variant="danger">
          {error}
        </Alert>
      ) : null}
      <ModalFooter>
        {blockedReason ? (
          <Button onClick={onClose} type="button">
            知道了
          </Button>
        ) : (
          <>
            <Button disabled={isPending} onClick={onClose} type="button" variant="outline">
              取消
            </Button>
            <Button
              loading={isPending}
              onClick={async () => {
                setIsPending(true);
                setError("");
                try {
                  await onConfirm();
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : "没有成功，请重试");
                }
                setIsPending(false);
              }}
              type="button"
              variant={tone === "danger" ? "destructive" : "default"}
            >
              {confirmLabel}
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
