import { AnimatePresence, motion, useIsPresent } from "motion/react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { useMediaQuery } from "@/hooks/use-media-query";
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
      // 两层弹窗可能同时关闭，先后不固定，全部关掉后才恢复滚动。
      if (!openLayers.length) document.body.style.overflow = "";
      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  return layerRef;
}

const sheetQuery = "(max-width: 639.98px)";

const surfaceMotion = {
  dialog: {
    hidden: { opacity: 0, scale: 0.97, y: 12 },
    transition: { bounce: 0, duration: 0.3, type: "spring" },
    visible: { opacity: 1, scale: 1, y: 0 },
  },
  sheet: {
    hidden: { y: "100%" },
    transition: { bounce: 0, duration: 0.4, type: "spring" },
    visible: { y: 0 },
  },
} as const;

/**
 * Shared modal shell. 电脑上居中，手机上从底部弹出。All dialogs (confirm, detail,
 * create/edit forms) build on this to keep overlay, surface and a11y semantics
 * consistent across the console.
 *
 * isOpen 变成 false 时播放退场动画。页面直接不再渲染弹窗时，要在外面包一层 AnimatePresence 才有退场。
 */
export function Modal({ isOpen, ...props }: ModalProps) {
  // 挂在 body 上：弹窗里再打开确认框时，不受外层弹窗的滚动和动画影响。
  return createPortal(
    <AnimatePresence propagate>
      {isOpen ? <ModalSurface key="modal" {...props} /> : null}
    </AnimatePresence>,
    document.body,
  );
}

function ModalSurface({
  onClose,
  labelledBy,
  describedBy,
  className,
  children,
}: Omit<ModalProps, "isOpen">) {
  const isPresent = useIsPresent();
  const layerRef = useModalLayer(isPresent, onClose);
  const { hidden, transition, visible } =
    surfaceMotion[useMediaQuery(sheetQuery) ? "sheet" : "dialog"];

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop click-to-close; Escape is handled in useModalLayer
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6",
        // 退场时页面已经可以操作，不能再挡点击。
        !isPresent && "pointer-events-none",
      )}
      inert={!isPresent}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      {/* 遮罩单独淡入淡出，手机上弹窗滑动时保持不透明。 */}
      <motion.div
        animate={{ opacity: 1 }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/40"
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.section
        ref={layerRef}
        animate={visible}
        exit={hidden}
        initial={hidden}
        transition={transition}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn(
          "relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-panel bg-background p-5 text-foreground outline-none max-sm:max-w-none max-sm:rounded-b-none sm:max-h-full sm:p-6",
          className,
        )}
      >
        {children}
      </motion.section>
    </div>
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
