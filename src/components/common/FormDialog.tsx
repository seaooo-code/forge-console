import { X } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";

type FormDialogProps = {
  children: ReactNode;
  className?: string;
  describedBy?: string;
  isOpen: boolean;
  labelledBy?: string;
  /** 不传表示正在提交，暂时不能关闭。 */
  onClose?: () => void;
};

const FormDialogCloseContext = createContext<() => void>(() => {});

/**
 * 新建、编辑、发布表单统一用的弹窗：电脑上居中，手机上从底部弹出。
 * 用户输入过内容后，关闭前会先确认是否放弃，各表单不用自己处理。
 * 结构固定为 FormDialogHeader / FormDialogBody / FormDialogFooter，表单把三者包在 form 里即可。
 */
export function FormDialog({
  children,
  className,
  describedBy,
  isOpen,
  labelledBy,
  onClose,
}: FormDialogProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const hasInputRef = useRef(false);
  const requestClose = useCallback(() => {
    if (onClose && hasInputRef.current) setIsConfirming(true);
    else onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) hasInputRef.current = false;
  }, [isOpen]);

  return (
    <FormDialogCloseContext.Provider value={requestClose}>
      <Modal
        className={cn(
          "flex max-w-lg flex-col overflow-hidden p-0 sm:max-h-[88vh] sm:p-0",
          className,
        )}
        describedBy={describedBy}
        isOpen={isOpen}
        labelledBy={labelledBy}
        onClose={requestClose}
      >
        {/* 只认用户自己的输入：默认值加载完成时，下拉框也会派发一次变更事件。 */}
        <div
          className="contents"
          onInput={(event) => {
            if (event.nativeEvent.isTrusted) hasInputRef.current = true;
          }}
        >
          {children}
        </div>
      </Modal>
      <ConfirmDialog
        cancelLabel="继续填写"
        confirmLabel="放弃"
        description="已经填写的内容不会保存。"
        isOpen={isOpen && isConfirming}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          hasInputRef.current = false;
          onClose?.();
        }}
        title="放弃填写的内容？"
        tone="danger"
      />
    </FormDialogCloseContext.Provider>
  );
}

export function FormDialogHeader({
  children,
  description,
  descriptionId,
  title,
  titleId,
}: {
  children?: ReactNode;
  description?: ReactNode;
  descriptionId?: string;
  title: ReactNode;
  titleId?: string;
}) {
  const requestClose = useContext(FormDialogCloseContext);
  return (
    <div className="flex shrink-0 items-start gap-3 px-5 pt-5 pb-4 sm:px-6">
      <div className="min-w-0 flex-1 space-y-1">
        <h2 id={titleId} className="m-0 font-semibold text-lg tracking-tight">
          {title}
        </h2>
        {description ? (
          <p id={descriptionId} className="m-0 text-muted-foreground text-sm">
            {description}
          </p>
        ) : null}
        {children}
      </div>
      <Button
        aria-label="关闭"
        className="-mt-1 -mr-2 shrink-0 text-muted-foreground"
        onClick={requestClose}
        size="icon"
        type="button"
        variant="ghost"
      >
        <X />
      </Button>
    </div>
  );
}

export function FormDialogBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-4 sm:px-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FormDialogFooter({
  className,
  children,
  message,
}: {
  className?: string;
  children: ReactNode;
  /** 提交结果等提示，固定在按钮上面，内容再长也看得到。 */
  message?: ReactNode;
}) {
  return (
    <div className={cn("shrink-0 bg-background px-5 pt-3 pb-5 sm:px-6", className)}>
      {message ? <div className="mb-3 grid gap-2">{message}</div> : null}
      <div className="flex justify-end gap-2 max-sm:[&>*]:flex-1">{children}</div>
    </div>
  );
}

/** 表单里的「取消」：填了内容时会先确认。 */
export function FormDialogCancel({ disabled }: { disabled?: boolean }) {
  return (
    <Button
      disabled={disabled}
      onClick={useContext(FormDialogCloseContext)}
      type="button"
      variant="outline"
    >
      取消
    </Button>
  );
}
