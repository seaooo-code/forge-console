import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  buildsAllQueryKey,
  buildsRootQueryKey,
  buildsSnapshotQueryKey,
  cancelBuild,
  fetchAllBuildsSnapshot,
  fetchBuildsSnapshot,
  retryBuild,
} from "@/api/builds";
import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/api/modules";
import { usePagination } from "@/hooks/use-pagination";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import { fetchAllReleaseRecordsSnapshot, releaseRecordsAllQueryKey } from "@/pages/release-records";

import {
  buildDetailQueryKey,
  buildLogsQueryKey,
  fetchBuildLogsAfter,
} from "../api/builds-snapshot";
import {
  buildListRefetchIntervalMs,
  buildLogsRefetchIntervalMs,
  buildStatusLabels,
} from "../constants";
import type {
  ActiveFullReleaseTarget,
  BuildCreateResult,
  BuildListFilters,
  BuildLogState,
  BuildRunRecord,
} from "../types";
import { buildReleaseTargetKey, isLiveBuildStatus } from "../utils";

export function useBuildsPageData(filters: BuildListFilters) {
  const { clampPage, page, pageSize, resetPage, setPage, setPageSize } = usePagination();
  const {
    data: snapshot,
    error,
    isFetching,
    refetch,
  } = useQuery({
    placeholderData: keepPreviousData,
    queryFn: () => fetchBuildsSnapshot({ ...filters, page, pageSize }),
    queryKey: buildsSnapshotQueryKey({ ...filters, page, pageSize }),
    // 当前页有排队或执行中的构建时轮询，构建结束后行状态自动更新。
    refetchInterval: (query) =>
      query.state.data?.builds.some((build) => isLiveBuildStatus(build.status))
        ? buildListRefetchIntervalMs
        : false,
  });
  const { data: overviewSnapshot } = useQuery({
    queryFn: () => fetchAllBuildsSnapshot({ applicationId: filters.applicationId }),
    queryKey: buildsAllQueryKey({ applicationId: filters.applicationId }),
  });
  const { data: modulesSnapshot, isFetching: isModulesFetching } = useQuery({
    queryFn: () => fetchAllModulesSnapshot({ applicationId: filters.applicationId }),
    queryKey: modulesAllQueryKey({ applicationId: filters.applicationId }),
  });
  const { data: environmentSnapshot, isFetching: isEnvironmentsFetching } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const { data: releaseRecordsSnapshot } = useQuery({
    queryFn: () => fetchAllReleaseRecordsSnapshot({ applicationId: filters.applicationId }),
    queryKey: releaseRecordsAllQueryKey({ applicationId: filters.applicationId }),
  });

  const buildsById = useMemo(
    () => new Map(overviewSnapshot?.builds.map((build) => [build.id, build]) ?? []),
    [overviewSnapshot],
  );
  const activeFullReleaseByTarget = useMemo(() => {
    const releases = new Map<string, ActiveFullReleaseTarget>();

    for (const record of releaseRecordsSnapshot?.records ?? []) {
      if (record.status !== "active" || record.releaseType !== "full") {
        continue;
      }

      releases.set(
        buildReleaseTargetKey(
          record.moduleId,
          record.environment,
          record.runtimeVersion,
          record.channel,
        ),
        {
          branch: record.buildBranch,
          build: buildsById.get(record.buildRecordId),
          buildId: record.buildRecordId,
          buildNumber: record.buildNumber,
          commit: record.commit,
        },
      );
    }

    return releases;
  }, [buildsById, releaseRecordsSnapshot]);
  // 默认渠道下正在比例灰度的构建 → 灰度比例。
  const activeGrayPercentageByBuildId = useMemo(() => {
    const grays = new Map<string, number>();
    for (const record of releaseRecordsSnapshot?.records ?? []) {
      if (
        record.status === "active" &&
        record.releaseType === "gray" &&
        record.grayStrategy === "percentage" &&
        record.channel === ""
      ) {
        grays.set(record.buildRecordId, record.grayPercentage);
      }
    }
    return grays;
  }, [releaseRecordsSnapshot]);
  const applicationSlugByModuleId = useMemo(
    () =>
      new Map(modulesSnapshot?.modules.map((module) => [module.id, module.applicationSlug ?? ""])),
    [modulesSnapshot],
  );
  const moduleOptions = useMemo(
    () =>
      modulesSnapshot?.modules.map((module) => ({
        applicationName: module.applicationName,
        defaultBranch: module.defaultBranch ?? "",
        label: module.name,
        repositoryFullName: module.repositoryFullName || module.repository,
        value: module.id,
      })) ?? [],
    [modulesSnapshot],
  );
  const environmentOptions = useMemo(
    () =>
      environmentSnapshot?.environments.map((environment) => ({
        label: environment.name,
        value: environment.id,
      })) ?? [],
    [environmentSnapshot],
  );
  return {
    activeFullReleaseByTarget,
    activeGrayPercentageByBuildId,
    applicationSlugByModuleId,
    clampPage,
    environmentOptions,
    error,
    isEnvironmentsFetching,
    isFetching,
    isModulesFetching,
    moduleOptions,
    page,
    pageSize,
    refetch,
    resetPage,
    setPage,
    setPageSize,
    snapshot,
  };
}

/**
 * 增量拉取构建日志：每次从缓存里已读到的 seq 之后继续读，拼接到已有内容上。
 * 未读完时每 2 秒轮询一次，`finished` 为 true 或请求出错后停止；
 * 组件卸载后 Query 没有观察者，refetchInterval 随之停止。
 */
export function useBuildLogs(buildId: string) {
  const queryClient = useQueryClient();

  return useQuery({
    queryFn: () =>
      fetchBuildLogsAfter(
        buildId,
        queryClient.getQueryData<BuildLogState>(buildLogsQueryKey(buildId)),
      ),
    queryKey: buildLogsQueryKey(buildId),
    refetchInterval: (query) =>
      query.state.data?.finished || query.state.status === "error"
        ? false
        : buildLogsRefetchIntervalMs,
    // 只靠 refetchInterval 驱动增量读取，避免聚焦窗口或重新挂载时额外请求。
    refetchOnWindowFocus: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * 构建的取消和重试。取消先弹确认框；成功后刷新构建列表和对应构建的详情。
 * onCanceled、onRetried 用来给页面写提示，重试成功时一般顺便打开新构建。
 */
export function useBuildActions({
  onCanceled,
  onRetried,
}: {
  onCanceled: (build: BuildRunRecord) => void;
  onRetried: (source: BuildRunRecord, created: BuildCreateResult) => void;
}) {
  const queryClient = useQueryClient();
  const [cancelTarget, setCancelTarget] = useState<BuildRunRecord | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const [retryingBuildId, setRetryingBuildId] = useState("");
  const [actionError, setActionError] = useState("");

  const refresh = useCallback(
    async (buildIds: string[]) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: buildsRootQueryKey }),
        ...buildIds.map((buildId) =>
          queryClient.invalidateQueries({ queryKey: buildDetailQueryKey(buildId) }),
        ),
      ]);
    },
    [queryClient],
  );

  const requestCancel = useCallback((build: BuildRunRecord) => {
    setActionError("");
    setCancelTarget(build);
  }, []);

  const confirmCancel = useCallback(async () => {
    if (!cancelTarget) {
      return;
    }
    setIsCanceling(true);
    try {
      await cancelBuild(cancelTarget.id);
      onCanceled(cancelTarget);
      setCancelTarget(null);
      await refresh([cancelTarget.id]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "取消构建失败，请稍后重试");
      setCancelTarget(null);
    } finally {
      setIsCanceling(false);
    }
  }, [cancelTarget, onCanceled, refresh]);

  const retry = useCallback(
    async (build: BuildRunRecord) => {
      setActionError("");
      setRetryingBuildId(build.id);
      try {
        const created = await retryBuild(build.id);
        onRetried(build, created);
        await refresh([build.id, created.id]);
      } catch (error) {
        setActionError(error instanceof Error ? error.message : "重试构建失败，请稍后重试");
      } finally {
        setRetryingBuildId("");
      }
    },
    [onRetried, refresh],
  );

  return {
    actionError,
    cancelTarget,
    clearActionError: () => setActionError(""),
    closeCancel: () => setCancelTarget(null),
    confirmCancel,
    isCanceling,
    requestCancel,
    retry,
    retryingBuildId,
  };
}

/**
 * 构建结束提醒：本页看到某个构建从排队或执行中变为结束时回调一次。
 * 页面在后台时把标题改成结果，回到页面后恢复，切走浏览器也能看到构建结束了。
 */
export function useBuildFinishedNotice(
  builds: BuildRunRecord[] | undefined,
  onFinished: (build: BuildRunRecord) => void,
) {
  const liveIdsRef = useRef<Set<string>>(new Set());
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    if (!builds) {
      return;
    }
    const finished = builds.filter(
      (build) => liveIdsRef.current.has(build.id) && !isLiveBuildStatus(build.status),
    );
    liveIdsRef.current = new Set(
      builds.filter((build) => isLiveBuildStatus(build.status)).map((build) => build.id),
    );
    for (const build of finished) {
      onFinishedRef.current(build);
    }
    const last = finished.at(-1);
    if (!last || !document.hidden) {
      return;
    }
    const originalTitle = document.title;
    document.title = `构建 #${last.number} ${buildStatusLabels[last.status]} · ${originalTitle}`;
    const restore = () => {
      if (!document.hidden) {
        document.title = originalTitle;
        document.removeEventListener("visibilitychange", restore);
      }
    };
    document.addEventListener("visibilitychange", restore);
    return () => document.removeEventListener("visibilitychange", restore);
  }, [builds]);
}
