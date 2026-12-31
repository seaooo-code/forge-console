import type { ReactNode } from "react";

import { PageErrorState } from "./PageErrorState";

type EntityListProps<T> = {
  children: (item: T) => ReactNode;
  /** 一条都没有时显示的 PageEmptyState。 */
  empty: ReactNode;
  errorTitle: string;
  /** 还没加载完时为 undefined。 */
  items: T[] | undefined;
  query: { error: Error | null; refetch: () => unknown };
};

/** 设置类页面的列表：统一处理加载中、加载失败和空列表，每条用 EntityCard 显示。 */
export function EntityList<T>({ children, empty, errorTitle, items, query }: EntityListProps<T>) {
  if (!items) {
    return query.error ? (
      <PageErrorState
        message={query.error.message}
        onRetry={() => void query.refetch()}
        title={errorTitle}
      />
    ) : (
      <div className="grid gap-3">
        <div className="h-30 animate-pulse rounded-[22px] bg-card" />
        <div className="h-30 animate-pulse rounded-[22px] bg-card" />
      </div>
    );
  }
  if (!items.length) return empty;
  return <ul className="m-0 grid list-none gap-3 p-0">{items.map(children)}</ul>;
}
