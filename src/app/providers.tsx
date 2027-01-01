import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import type { PropsWithChildren } from "react";
import { BrowserRouter } from "react-router";

import { queryClient } from "@/lib/query-client";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* 系统开了「减少动态效果」时，Motion 的位移和缩放动画都跳过。 */}
      <MotionConfig reducedMotion="user">
        <BrowserRouter>{children}</BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
