import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { buildDetailQueryKey } from "../api/builds-snapshot";
import { useBuildLogs } from "../hooks";

/** 距离底部小于该像素时视为停在底部，继续跟随新日志。 */
const followThresholdPx = 16;

export function BuildLogPanel({ buildId, isLive }: { buildId: string; isLive: boolean }) {
  const queryClient = useQueryClient();
  const { data, error, isError, isFetching, refetch } = useBuildLogs(buildId);
  const viewportRef = useRef<HTMLElement>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const content = data?.content ?? "";
  const isFinished = Boolean(data?.finished);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport && isFollowing && content) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [content, isFollowing]);

  // 日志读完说明构建已结束，立即刷新详情，不用等状态轮询的下一个周期。
  useEffect(() => {
    if (isFinished && isLive) {
      void queryClient.invalidateQueries({ queryKey: buildDetailQueryKey(buildId) });
    }
  }, [buildId, isFinished, isLive, queryClient]);

  return (
    <div>
      {isError ? (
        <Alert className="mb-3 items-center" variant="danger">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {error instanceof Error ? error.message : "日志加载失败"}
            <Button disabled={isFetching} onClick={() => void refetch()} size="sm" type="button">
              重试
            </Button>
          </span>
        </Alert>
      ) : null}
      <div className="relative">
        {/* 日志区可以滚动，需要能用键盘聚焦。 */}
        <section
          ref={viewportRef}
          aria-label="构建日志"
          className="max-h-[min(60vh,640px)] min-h-60 overflow-auto rounded-[20px] bg-[#1d1d23] px-4 py-3.5 text-[#e8e8ee] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:bg-[#121216]"
          onScroll={(event) => {
            const viewport = event.currentTarget;
            const distanceToBottom =
              viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
            setIsFollowing(distanceToBottom < followThresholdPx);
          }}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: 见上
          tabIndex={0}
        >
          {content ? (
            <pre className="m-0 whitespace-pre-wrap font-mono text-xs leading-6 [overflow-wrap:anywhere]">
              {content}
            </pre>
          ) : (
            <div className="flex min-h-52 items-center justify-center gap-2 text-[#b4b5c1] text-sm">
              {!data && !isError ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  正在加载日志
                </>
              ) : isFinished ? (
                "这次构建没有日志，或者日志已经过期清理"
              ) : (
                "等待构建输出日志"
              )}
            </div>
          )}
        </section>
        {!isFollowing && !isFinished ? (
          <Button
            className="absolute right-4 bottom-4 bg-white text-[#17171b] hover:bg-white/90"
            onClick={() => setIsFollowing(true)}
            type="button"
          >
            <ArrowDownToLine />
            回到最新
          </Button>
        ) : null}
      </div>
      <p className="m-0 mt-2 text-muted-foreground text-xs">
        密钥已隐藏。日志超过 5 MB 时，后半段在构建结束后才能看到。
      </p>
    </div>
  );
}
