import { useEffect } from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/use-toast-store";

/** 结果提示的显示位置，全站只在控制台框架里放一个。 */
export function Toaster() {
  const message = useToastStore((state) => state.message);
  const clear = useToastStore((state) => state.clear);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(clear, message.link ? 6000 : 3200);
    return () => window.clearTimeout(timer);
  }, [clear, message]);

  return (
    <output
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed bottom-24 left-1/2 z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-foreground px-5 py-2.5 text-background text-sm shadow-raise transition-all motion-reduce:transition-none lg:bottom-8",
        message ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
      )}
    >
      <span className="min-w-0">{message?.text}</span>
      {message?.link ? (
        <Link
          className="pointer-events-auto -my-2.5 shrink-0 py-2.5 font-medium underline underline-offset-4"
          onClick={clear}
          to={message.link.href}
        >
          {message.link.label}
        </Link>
      ) : null}
    </output>
  );
}
