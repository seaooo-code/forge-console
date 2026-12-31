import { useCallback, useMemo } from "react";
import { useLocation, useSearchParams } from "react-router";

const defaultPageSize = 20;

/** 各列表页最近一次的筛选，从详情返回列表时恢复。 */
const lastListSearch = new Map<string, string>();

/** 列表页地址，带上最近一次的筛选和页码。 */
export const listHref = (path: string) => `${path}${lastListSearch.get(path) ?? ""}`;

/**
 * 列表页的筛选和分页，保存在地址栏里：刷新、返回和分享链接时都不丢。
 * defaults 的键就是地址参数名，值为空表示不筛选；修改筛选会回到第一页。
 */
export function useListParams<TFilters extends Record<string, string>>(defaults: TFilters) {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  lastListSearch.set(pathname, search ? `?${search}` : "");

  // defaults 每次渲染都是新对象，只按地址变化重新计算。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 见上
  const filters = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(defaults).map(([key, value]) => [key, searchParams.get(key) ?? value]),
      ) as TFilters,
    [search],
  );

  const update = useCallback(
    (patch: Record<string, number | string>, keepPage = false) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!keepPage) next.delete("page");
          for (const [key, value] of Object.entries(patch)) {
            if (value === "") next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const setFilters = useCallback((patch: Partial<TFilters>) => update(patch as TFilters), [update]);
  const setPage = useCallback(
    (page: number) => update({ page: page > 1 ? page : "" }, true),
    [update],
  );
  const setPageSize = useCallback(
    (size: number) => update({ pageSize: size === defaultPageSize ? "" : size }),
    [update],
  );

  return {
    filters,
    page: Math.max(1, Number(searchParams.get("page")) || 1),
    pageSize: Number(searchParams.get("pageSize")) || defaultPageSize,
    setFilters,
    setPage,
    setPageSize,
  };
}
