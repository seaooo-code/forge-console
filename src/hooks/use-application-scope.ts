import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useApplicationScopeStore } from "@/store/use-application-scope-store";

/** 当前应用。地址里带 applicationId 时（从别处跳转或分享的链接）以地址为准，并记为当前应用。 */
export function useApplicationScope() {
  const [searchParams] = useSearchParams();
  const storedId = useApplicationScopeStore((state) => state.applicationId);
  const setApplicationId = useApplicationScopeStore((state) => state.setApplicationId);
  const queryId = searchParams.get("applicationId")?.trim() ?? "";

  useEffect(() => {
    if (queryId) setApplicationId(queryId);
  }, [queryId, setApplicationId]);

  return queryId || storedId;
}
