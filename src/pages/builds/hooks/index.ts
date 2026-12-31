import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";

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
import { createBuildRelease } from "@/api/releases";
import { usePermission } from "@/hooks/use-permission";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import {
  fetchAllReleaseRecordsSnapshot,
  releaseRecordsAllQueryKey,
  releaseRecordsSnapshotQueryKey,
} from "@/pages/release-records";
import { showToast } from "@/store/use-toast-store";
import { toBuildReleaseInput } from "@/utils";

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
  BuildListFilters,
  BuildLogState,
  BuildReleaseFormState,
  BuildRunRecord,
} from "../types";
import { buildReleaseTargetKey, getBuildReleaseState, isLiveBuildStatus } from "../utils";

export function useBuildsPageData(filters: BuildListFilters, page: number, pageSize: number) {
  const {
    data: snapshot,
    error,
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
  const { data: modulesSnapshot, isFetching: isModulesFetching } = useQuery({
    queryFn: () => fetchAllModulesSnapshot({ applicationId: filters.applicationId }),
    queryKey: modulesAllQueryKey({ applicationId: filters.applicationId }),
  });
  const { data: environmentSnapshot, isFetching: isEnvironmentsFetching } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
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
    environmentOptions,
    error,
    isEnvironmentsFetching,
    isModulesFetching,
    moduleOptions,
    refetch,
    snapshot,
  };
}

/** 构建在默认渠道下的线上状态，以及它所在位置生效中的全量发布。列表和详情共用。 */
export function useBuildReleaseStates(applicationId: string) {
  const { data: buildsSnapshot } = useQuery({
    queryFn: () => fetchAllBuildsSnapshot({ applicationId }),
    queryKey: buildsAllQueryKey({ applicationId }),
  });
  const { data: releaseRecordsSnapshot } = useQuery({
    queryFn: () => fetchAllReleaseRecordsSnapshot({ applicationId, status: "active" }),
    queryKey: releaseRecordsAllQueryKey({ applicationId, status: "active" }),
  });

  const { fullByTarget, grayByBuildId } = useMemo(() => {
    const buildsById = new Map(buildsSnapshot?.builds.map((build) => [build.id, build]));
    const fulls = new Map<string, ActiveFullReleaseTarget>();
    const grays = new Map<string, number>();
    for (const record of releaseRecordsSnapshot?.records ?? []) {
      if (record.releaseType === "full") {
        fulls.set(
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
      } else if (record.grayStrategy === "percentage" && record.channel === "") {
        grays.set(record.buildRecordId, record.grayPercentage);
      }
    }
    return { fullByTarget: fulls, grayByBuildId: grays };
  }, [buildsSnapshot, releaseRecordsSnapshot]);

  const getActiveFull = useCallback(
    (build: BuildRunRecord, channel = "") =>
      fullByTarget.get(
        buildReleaseTargetKey(build.moduleId, build.environment, build.runtimeVersion, channel),
      ),
    [fullByTarget],
  );
  const getReleaseState = useCallback(
    (build: BuildRunRecord) =>
      getBuildReleaseState(build, getActiveFull(build), grayByBuildId.get(build.id)),
    [getActiveFull, grayByBuildId],
  );

  return { getActiveFull, getReleaseState };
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

/** 构建的取消、重试和发布。取消和发布的弹窗由 BuildOperationDialogs 显示。 */
export function useBuildOperations() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, canRelease } = usePermission();
  const [cancelTarget, setCancelTarget] = useState<BuildRunRecord | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<BuildRunRecord | null>(null);
  const refresh = (buildId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: buildsRootQueryKey }),
      queryClient.invalidateQueries({ queryKey: buildDetailQueryKey(buildId) }),
    ]);
  const cancelMutation = useMutation({
    mutationFn: (build: BuildRunRecord) => cancelBuild(build.id),
    onSuccess: (_, build) => {
      setCancelTarget(null);
      showToast(`${build.module} 构建 ${build.number} 已取消`);
      return refresh(build.id);
    },
  });
  const retryMutation = useMutation({
    mutationFn: (build: BuildRunRecord) => retryBuild(build.id),
    onError: (error) => showToast(error.message || "没有构建成功，请重试"),
    onSuccess: (created, build) => {
      showToast(`已重新构建 ${build.module}`);
      navigate(`/builds/${encodeURIComponent(created.id)}`);
      return refresh(build.id);
    },
  });
  const releaseMutation = useMutation({
    mutationFn: ({ build, form }: { build: BuildRunRecord; form: BuildReleaseFormState }) =>
      createBuildRelease(toBuildReleaseInput(build.id, form)),
    onSuccess: async (created, { build }) => {
      setReleaseTarget(null);
      showToast(`${build.module} 已发布到${build.version}`, {
        href: `/release-records/${encodeURIComponent(created.id)}`,
        label: "查看发布",
      });
      await queryClient.invalidateQueries({ queryKey: releaseRecordsSnapshotQueryKey });
    },
  });

  return {
    canBuild: useCallback(
      (build: BuildRunRecord) => can("build:create", build.applicationId),
      [can],
    ),
    cancelMutation,
    cancelTarget,
    canPublish: useCallback(
      (build: BuildRunRecord) =>
        build.status === "success" && canRelease(build.applicationId, build.environmentProtected),
      [canRelease],
    ),
    closeCancel: () => {
      setCancelTarget(null);
      cancelMutation.reset();
    },
    closeRelease: () => {
      setReleaseTarget(null);
      releaseMutation.reset();
    },
    releaseMutation,
    releaseTarget,
    requestCancel: setCancelTarget,
    requestRelease: setReleaseTarget,
    retry: retryMutation.mutate,
    retryingBuildId: retryMutation.isPending ? retryMutation.variables.id : "",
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
