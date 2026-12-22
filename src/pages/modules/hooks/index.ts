import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { buildAdaptersQueryKey, fetchBuildAdapters } from "@/api/build-adapters";
import { applicationsAllQueryKey, fetchAllApplicationsSnapshot } from "@/pages/applications";
import { codeSourceConnectionsQueryKey, fetchCodeSourceConnections } from "@/pages/code-sources";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";

import {
  fetchAllModulesSnapshot,
  fetchModuleDetailSnapshot,
  moduleEditQueryKey,
  modulesAllQueryKey,
} from "../api/modules-snapshot";
import type { ModuleFormState } from "../types";
import { buildInitialForm } from "../utils";

export function useModuleFormData(mode: "create" | "edit", moduleId: string | undefined) {
  const isEditMode = mode === "edit";
  const editModuleId = isEditMode ? moduleId : undefined;
  const { data: applicationSnapshot, isFetching: isApplicationsFetching } = useQuery({
    queryFn: () => fetchAllApplicationsSnapshot(),
    queryKey: applicationsAllQueryKey,
  });
  const { data: moduleSnapshot, isFetching: isModuleFetching } = useQuery({
    queryFn: editModuleId ? () => fetchModuleDetailSnapshot(editModuleId) : skipToken,
    queryKey: moduleEditQueryKey(editModuleId),
  });
  const { data: connections, isFetching: isConnectionsFetching } = useQuery({
    queryFn: fetchCodeSourceConnections,
    queryKey: codeSourceConnectionsQueryKey,
  });
  const { data: environmentSnapshot } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  // 自动构建环境提交的是环境 code，接口里环境的 id 就是 code。
  const environmentOptions = useMemo(
    () =>
      environmentSnapshot?.environments.map((environment) => ({
        label: `${environment.name}（${environment.id}）`,
        value: environment.id,
      })) ?? [],
    [environmentSnapshot],
  );
  const activeConnections = useMemo(
    () => connections?.filter((connection) => connection.status === "active") ?? [],
    [connections],
  );
  const applicationOptions = useMemo(
    () =>
      applicationSnapshot?.applications.map((application) => ({
        label: application.name,
        value: application.id,
      })) ?? [],
    [applicationSnapshot],
  );
  const moduleRecord = editModuleId ? moduleSnapshot?.modules[0] : undefined;
  // 新建时只有一个可用连接就默认选中，减少一次点击。
  const fallbackConnectionId =
    !isEditMode && activeConnections.length === 1 ? activeConnections[0].id : "";
  const initialForm = useMemo(
    () =>
      buildInitialForm(
        isEditMode ? moduleRecord : undefined,
        applicationOptions[0]?.value,
        fallbackConnectionId,
      ),
    [applicationOptions, fallbackConnectionId, isEditMode, moduleRecord],
  );
  const form = useForm<ModuleFormState>({
    defaultValues: initialForm,
  });
  const { control, reset } = form;
  const selectedApplicationId = useWatch({ control, name: "applicationId" });
  const selectedKind = useWatch({ control, name: "kind" });
  const shouldLoadCommonModules = selectedKind === "Feature" && selectedApplicationId !== "";
  const commonModuleFilters = useMemo(
    () => ({
      applicationId: shouldLoadCommonModules ? selectedApplicationId : "",
      kind: "Common" as const,
    }),
    [selectedApplicationId, shouldLoadCommonModules],
  );
  const { data: commonModuleSnapshot } = useQuery({
    queryFn: shouldLoadCommonModules
      ? () => fetchAllModulesSnapshot(commonModuleFilters)
      : skipToken,
    queryKey: modulesAllQueryKey(commonModuleFilters),
  });
  const [formError, setFormError] = useState("");
  const commonModuleOptions = useMemo(
    () =>
      commonModuleSnapshot?.modules.filter(
        (module) => module.applicationId === selectedApplicationId && module.id !== editModuleId,
      ) ?? [],
    [commonModuleSnapshot, editModuleId, selectedApplicationId],
  );

  useEffect(() => {
    reset(initialForm);
    setFormError("");
  }, [initialForm, reset]);

  // 新建模块时，所选应用下还没有通用模块就默认选「通用模块」：功能模块必须依赖一个已有的通用模块。
  // 用户手动改过类型后不再自动切换。
  useEffect(() => {
    if (
      isEditMode ||
      !commonModuleSnapshot ||
      commonModuleOptions.length > 0 ||
      form.getFieldState("kind").isDirty
    ) {
      return;
    }
    form.setValue("kind", "Common");
  }, [commonModuleOptions.length, commonModuleSnapshot, form, isEditMode]);

  return {
    applicationOptions,
    applicationSnapshot,
    commonModuleOptions,
    connections: connections ?? [],
    editModuleId,
    environmentOptions,
    form,
    formError,
    hasActiveConnection: activeConnections.length > 0,
    isApplicationsFetching,
    isConnectionsFetching,
    isEditMode,
    isModuleFetching,
    moduleRecord,
    selectedKind,
    setFormError,
  };
}

/** 构建配置里可选的适配器列表；无读取权限（非平台管理员或应用 Owner）时返回 403。 */
export function useModuleBuildAdapters() {
  return useQuery({
    queryFn: () => fetchBuildAdapters(),
    queryKey: buildAdaptersQueryKey(),
    retry: false,
  });
}
