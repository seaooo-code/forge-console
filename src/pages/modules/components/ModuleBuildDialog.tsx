import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { buildsRootQueryKey, createBuild } from "@/api/builds";
import { BuildCreateDialog } from "@/pages/builds";
import { environmentsSnapshotQueryKey, fetchEnvironmentsSnapshot } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";

import type { ModuleRecord } from "../types";

/** 为一个模块新建构建，提交后进入构建详情。 */
export function ModuleBuildDialog({
  module,
  onClose,
}: {
  module: ModuleRecord;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const environments = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });

  return (
    <BuildCreateDialog
      environmentOptions={(environments.data?.environments ?? []).map((item) => ({
        label: item.name,
        value: item.id,
      }))}
      isEnvironmentsFetching={environments.isPending}
      isModulesFetching={false}
      isOpen
      moduleOptions={[
        {
          applicationName: module.applicationName,
          defaultBranch: module.defaultBranch ?? "",
          label: module.name,
          repositoryFullName: module.repositoryFullName,
          value: module.id,
        },
      ]}
      onClose={onClose}
      onSubmit={async (form) => {
        setError("");
        try {
          const build = await createBuild(form);
          showToast(`已开始构建 ${module.name}`);
          navigate(`/builds/${encodeURIComponent(build.id)}`);
          await queryClient.invalidateQueries({ queryKey: buildsRootQueryKey });
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "没有提交成功，请重试");
        }
      }}
      submitError={error}
    />
  );
}
