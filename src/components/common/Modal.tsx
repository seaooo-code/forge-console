import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

type ModalProps = {
  isOpen: boolean;
  onClose?: () => void;
  labelledBy?: string;
  describedBy?: string;
  className?: string;
  children: ReactNode;
};

/** 打开中的弹窗，后打开的在后面。确认框叠在详情弹窗上时，Esc 和 Tab 只作用于最上面一个。 */
const openLayers: HTMLElement[] = [];

const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 弹层共用的行为：打开后聚焦到弹层，Tab 不离开弹层，Esc 关闭，关闭后焦点回到原来的位置。 */
export function useModalLayer(isOpen: boolean, onClose?: () => void) {
  const layerRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const layer = layerRef.current;
    if (!isOpen || !layer) {
      return;
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    openLayers.push(layer);
    document.body.style.overflow = "hidden";
    if (!layer.contains(previousFocus)) {
      layer.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openLayers[openLayers.length - 1] !== layer || event.defaultPrevented) {
        return;
      }
      if (event.key === "Escape") {
        // 标记为已处理：关掉最上面一层后，下面一层的监听不再处理同一次按键。
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      // 下拉选项等浮层挂在 body 上，焦点在那里时不干预。
      if (event.key !== "Tab" || !layer.contains(document.activeElement)) {
        return;
      }
      const items = [...layer.querySelectorAll<HTMLElement>(focusableSelector)].filter(
        (item) => item.offsetParent !== null,
      );
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (!items.length || document.activeElement === edge || document.activeElement === layer) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      openLayers.splice(openLayers.indexOf(layer), 1);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  return layerRef;
}

/**
 * Shared modal shell. 电脑上居中，手机上从底部弹出。All dialogs (confirm, detail,
 * create/edit forms) build on this to keep overlay, surface and a11y semantics
 * consistent across the console.
 */
export function Modal({
  isOpen,
  onClose,
  labelledBy,
  describedBy,
  className,
  children,
}: ModalProps) {
  const layerRef = useModalLayer(isOpen, onClose);

  if (!isOpen) {
    return null;
  }

  // 挂在 body 上：弹窗里再打开确认框时，不受外层弹窗的滚动和动画影响。
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop click-to-close; Escape is handled in useModalLayer
    <div
      className="fade-in-0 fixed inset-0 z-50 flex animate-in items-end justify-center bg-black/40 duration-200 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <section
        ref={layerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn(
          "slide-in-from-bottom-4 max-h-[92dvh] w-full max-w-md animate-in overflow-y-auto overscroll-contain rounded-panel bg-background p-5 text-foreground outline-none duration-200 max-sm:max-w-none max-sm:rounded-b-none sm:max-h-full sm:p-6",
          className,
        )}
      >
        {children}
      </section>
    </div>,
    document.body,
  );
}

export function ModalHeader({
  title,
  description,
  titleId,
  descriptionId,
  children,
}: {
  title: string;
  description?: string;
  titleId?: string;
  descriptionId?: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h2 id={titleId} className="font-semibold text-foreground text-lg">
        {title}
      </h2>
      {description ? (
        <p id={descriptionId} className="text-muted-foreground text-sm leading-6">
          {description}
        </p>
      ) : null}
      {children}
    </div>
  );
}

export function ModalFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("mt-5 flex justify-end gap-2 max-sm:[&>*]:flex-1", className)}>
      {children}
    </div>
  );
}
