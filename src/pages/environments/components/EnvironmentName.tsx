import { useQuery } from "@tanstack/react-query";

import { EnvironmentLabel } from "@/components/common/EnvironmentIcon";

import {
  environmentsSnapshotQueryKey,
  fetchEnvironmentsSnapshot,
} from "../api/environments-snapshot";

/** 按环境 id 显示图标和名称。环境已删除或还没加载完时，只显示 fallback 里的名称。 */
export function EnvironmentName({
  className,
  environmentId,
  fallback,
}: {
  className?: string;
  environmentId: string;
  fallback: string;
}) {
  const { data } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const environment = data?.environments.find((item) => item.id === environmentId);
  return environment ? (
    <EnvironmentLabel className={className} environment={environment} />
  ) : (
    <span className={className}>{fallback}</span>
  );
}
