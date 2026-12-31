import { useQuery } from "@tanstack/react-query";

import { buildsAllQueryKey, fetchAllBuildsSnapshot } from "@/api/builds";
import { fetchRoleRequests, roleRequestsQueryKey } from "@/api/roles";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";
import { useAuthStore } from "@/store/use-auth-store";
import { latestFailedBuilds } from "@/utils";

/** 等我审批的权限申请数。 */
export function usePendingRequestCount() {
  const hasSession = useAuthStore((state) => Boolean(state.session));
  const { data } = useQuery({
    enabled: hasSession,
    queryFn: () => fetchRoleRequests("review", "pending"),
    queryKey: roleRequestsQueryKey("review", "pending"),
    refetchInterval: 60_000,
  });
  return data?.length ?? 0;
}

/** 当前应用里最近一次构建失败、还没处理的模块和环境数。和线上现状、构建页共用同一份构建列表缓存。 */
export function useFailedBuildCount() {
  const applicationId = useApplicationScopeStore((state) => state.applicationId);
  const { data } = useQuery({
    enabled: Boolean(applicationId),
    queryFn: () => fetchAllBuildsSnapshot({ applicationId }),
    queryKey: buildsAllQueryKey({ applicationId }),
  });
  return data ? latestFailedBuilds(data.builds).length : 0;
}
