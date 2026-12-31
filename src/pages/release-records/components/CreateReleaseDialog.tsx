import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { type Control, Controller, type FieldErrors, useForm } from "react-hook-form";

import { CommitCard } from "@/components/common/CommitInfo";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { MainlineReleaseNotice } from "@/components/common/MainlineReleaseNotice";
import { ReleaseAudienceFields } from "@/components/common/ReleaseAudienceFields";
import { ReleaseChannelField } from "@/components/common/ReleaseChannelField";
import { ReleaseCommitDiff } from "@/components/common/ReleaseCommitDiff";
import { ReleaseUpdateModeField } from "@/components/common/ReleaseUpdateModeField";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EnvironmentName } from "@/pages/environments";
import type { BuildRunRecord } from "@/types/builds";
import type { BuildReleaseFormState } from "@/types/releases";
import { defaultReleaseRolloutForm, relativeTime } from "@/utils";

import {
  fetchAllReleaseRecordsSnapshot,
  releaseRecordsAllQueryKey,
} from "../api/release-records-snapshot";

export type CreateReleaseFormState = BuildReleaseFormState & {
  buildRecordId: string;
  /** 只用来筛选构建，不随发布提交。 */
  environment: string;
  moduleId: string;
};

type CreateReleaseDialogProps = {
  /** 模块 ID 到所属应用 slug 的映射，用来读取构建所属应用的发布渠道。 */
  applicationSlugByModuleId: Map<string, string>;
  /** 成功的构建，按创建时间倒序。 */
  builds: BuildRunRecord[];
  /** 列表当前的筛选，用作默认的模块和环境。 */
  defaults: { environment: string; moduleId: string };
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (form: CreateReleaseFormState) => void;
  submitError: string;
};

export function CreateReleaseDialog({
  applicationSlugByModuleId,
  builds,
  defaults,
  isSubmitting,
  onClose,
  onSubmit,
  submitError,
}: CreateReleaseDialogProps) {
  const initialBuild =
    builds.find(
      (build) =>
        (!defaults.moduleId || build.moduleId === defaults.moduleId) &&
        (!defaults.environment || build.environment === defaults.environment),
    ) ?? builds[0];
  const {
    control,
    formState: { errors },
    handleSubmit,
    setValue,
    watch,
  } = useForm<CreateReleaseFormState>({
    defaultValues: {
      ...defaultReleaseRolloutForm,
      buildRecordId: initialBuild?.id ?? "",
      channel: "",
      environment: initialBuild?.environment ?? "",
      // 比例灰度默认 1%：0% 等于没有放量，先给极少量用户验证。
      grayPercentage: 1,
      moduleId: initialBuild?.moduleId ?? "",
      releaseType: "full",
    },
  });
  const [buildRecordId, channel, environment, moduleId, releaseType] = watch([
    "buildRecordId",
    "channel",
    "environment",
    "moduleId",
    "releaseType",
  ]);
  const moduleOptions = useMemo(
    () => [...new Map(builds.map((build) => [build.moduleId, build.module])).entries()],
    [builds],
  );
  const environmentOptions = useMemo(
    () => [
      // 构建记录的 version 字段是环境名称。
      ...new Map(
        builds
          .filter((build) => build.moduleId === moduleId)
          .map((build) => [build.environment, build.version]),
      ).entries(),
    ],
    [builds, moduleId],
  );
  const buildOptions = builds.filter(
    (build) => build.moduleId === moduleId && build.environment === environment,
  );
  const selectedBuild = builds.find((build) => build.id === buildRecordId);
  /** 换了模块或环境时自动选上最新的成功构建，渠道清空（换模块可能换了应用）。 */
  const selectLatest = (nextModuleId: string, nextEnvironment?: string) => {
    const latest = builds.find(
      (build) =>
        build.moduleId === nextModuleId &&
        (!nextEnvironment || build.environment === nextEnvironment),
    );
    setValue("moduleId", nextModuleId);
    setValue("environment", latest?.environment ?? "");
    setValue("buildRecordId", latest?.id ?? "", { shouldValidate: true });
    setValue("channel", "");
  };

  // 选中构建所在模块和环境里生效中的发布，用来展示和线上全量相差的提交。
  const activeReleaseFilters = {
    environment: selectedBuild?.environment ?? "",
    moduleId: selectedBuild?.moduleId ?? "",
    status: "active" as const,
  };
  const { data: activeReleases } = useQuery({
    queryFn: selectedBuild ? () => fetchAllReleaseRecordsSnapshot(activeReleaseFilters) : skipToken,
    queryKey: releaseRecordsAllQueryKey(activeReleaseFilters),
  });
  const onlineFull = activeReleases?.records.find(
    (record) =>
      record.releaseType === "full" &&
      record.runtimeVersion === selectedBuild?.runtimeVersion &&
      record.channel === channel,
  );
  const isDuplicateFull =
    releaseType === "full" &&
    Boolean(selectedBuild) &&
    onlineFull?.buildRecordId === selectedBuild?.id;

  return (
    <FormDialog
      className="max-w-lg"
      describedBy="release-create-dialog-description"
      isOpen
      labelledBy="release-create-dialog-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
        <FormDialogHeader
          description="选好模块和环境，会自动带出最新的成功构建。"
          descriptionId="release-create-dialog-description"
          title="新建发布"
          titleId="release-create-dialog-title"
        />

        <FormDialogBody className="space-y-5">
          {builds.length === 0 ? (
            <Alert variant="warning">还没有成功的构建，先完成一次构建再来发布。</Alert>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field htmlFor="release-create-module" label="模块">
                  <Controller
                    control={control}
                    name="moduleId"
                    render={({ field }) => (
                      <Select
                        // Radix Select 在选项变化时会回传一次空值，忽略它。
                        onValueChange={(value) => value && selectLatest(value)}
                        value={field.value}
                      >
                        <SelectTrigger className="w-full" id="release-create-module">
                          <SelectValue placeholder="选择模块" />
                        </SelectTrigger>
                        <SelectContent>
                          {moduleOptions.map(([id, name]) => (
                            <SelectItem key={id} value={id}>
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
                <Field htmlFor="release-create-environment" label="环境">
                  <Controller
                    control={control}
                    name="environment"
                    render={({ field }) => (
                      <Select
                        onValueChange={(value) => value && selectLatest(moduleId, value)}
                        value={field.value}
                      >
                        <SelectTrigger className="w-full" id="release-create-environment">
                          <SelectValue placeholder="选择环境" />
                        </SelectTrigger>
                        <SelectContent>
                          {environmentOptions.map(([id, name]) => (
                            <SelectItem key={id} value={id}>
                              <EnvironmentName environmentId={id} fallback={name} />
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>

              <Field
                error={errors.buildRecordId?.message}
                htmlFor="release-create-build"
                label="构建"
              >
                <Controller
                  control={control}
                  name="buildRecordId"
                  render={({ field }) => (
                    <Select
                      onValueChange={(value) => value && field.onChange(value)}
                      value={field.value}
                    >
                      <SelectTrigger className="w-full" id="release-create-build">
                        <SelectValue placeholder="选择构建" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildOptions.map((build) => (
                          <SelectItem key={build.id} value={build.id}>
                            {`${build.number}　${build.commit.title || build.branch}，${relativeTime(build.createdAtRaw)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  rules={{ required: "请选择构建" }}
                />
              </Field>

              {/* 这个表单只比通用发布表单多三个选择构建用的字段。 */}
              <ReleaseAudienceFields
                control={control as unknown as Control<BuildReleaseFormState>}
                errors={errors as FieldErrors<BuildReleaseFormState>}
                idPrefix="release-create"
              />
            </>
          )}

          {selectedBuild ? (
            <>
              <section className="space-y-1.5">
                <h3 className="mb-2 font-medium text-sm">要发布的代码</h3>
                <CommitCard commit={selectedBuild.commit} />
                {releaseType === "full" ? (
                  <MainlineReleaseNotice
                    branch={selectedBuild.branch}
                    defaultBranch={selectedBuild.defaultBranch}
                  />
                ) : null}
                <ReleaseCommitDiff
                  branch={selectedBuild.branch}
                  buildId={selectedBuild.id}
                  commitSha={selectedBuild.commitSha}
                  moduleId={selectedBuild.moduleId}
                  online={
                    onlineFull && {
                      branch: onlineFull.buildBranch,
                      buildId: onlineFull.buildRecordId,
                      buildNumber: onlineFull.buildNumber,
                      commit: onlineFull.commit,
                    }
                  }
                />
              </section>
              <Controller
                control={control}
                name="channel"
                render={({ field }) => (
                  <ReleaseChannelField
                    applicationSlug={applicationSlugByModuleId.get(selectedBuild.moduleId) ?? ""}
                    id="release-create-channel"
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
              <Controller
                control={control}
                name="updateMode"
                render={({ field }) => (
                  <ReleaseUpdateModeField
                    id="release-create-update-mode"
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            </>
          ) : null}
        </FormDialogBody>

        <FormDialogFooter
          message={
            isDuplicateFull || submitError ? (
              <>
                {" "}
                {isDuplicateFull ? (
                  <Alert variant="warning">这个构建已经是线上全量，不需要再发布。</Alert>
                ) : null}
                {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
              </>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button
            disabled={isDuplicateFull || builds.length === 0}
            loading={isSubmitting}
            type="submit"
          >
            {releaseType === "full" ? "发布给全部用户" : "开始灰度"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
