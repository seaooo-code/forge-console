import { useCallback, useSyncExternalStore } from "react";

/** 手机和竖屏平板布局的断点，与 Tailwind 的 lg 一致。 */
export const phoneLayoutQuery = "(max-width: 1023.98px)";

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false);
}
