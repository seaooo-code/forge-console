import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { fetchModuleDetailSnapshot, moduleDetailQueryKey } from "@/api/modules";

import { CommitCard } from "@/components/common/CommitInfo";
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
import { defaultReleaseRolloutForm } from "@/utils";

import type { ActiveFullReleaseTarget, BuildReleaseFormState, BuildRunRecord } from "../types";
import { isBuildOlderThanActiveRelease } from "../utils";

export function BuildReleaseDialog({
  build,
  getActiveFullRelease,
  isSubmitting,
  onClose,
  onSubmit,
  submitError,
}: {
  build: BuildRunRecord;
  /** 返回该构建所在模块、环境、运行时版本下指定渠道生效中的全量发布。 */
  getActiveFullRelease: (channel: string) => ActiveFullReleaseTarget | undefined;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (form: BuildReleaseFormState) => void;
  submitError: string;
}) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    watch,
  } = useForm<BuildReleaseFormState>({
    defaultValues: {
      ...defaultReleaseRolloutForm,
      channel: "",
      // 比例灰度默认 1%：0% 等于没有放量，先给极少量用户验证。
      grayPercentage: 1,
      releaseType: "full",
    },
  });
  const releaseType = watch("releaseType");
  const activeFullRelease = getActiveFullRelease(watch("channel"));
  const isDuplicateFullRelease = releaseType === "full" && activeFullRelease?.buildId === build.id;
  const isRollbackFullRelease =
    releaseType === "full" &&
    Boolean(
      activeFullRelease &&
        activeFullRelease.buildId !== build.id &&
        isBuildOlderThanActiveRelease(build, activeFullRelease),
    );

  // 渠道列表按应用读取，应用标识只在模块上有。
  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchModuleDetailSnapshot(build.moduleId),
    queryKey: moduleDetailQueryKey(build.moduleId),
  });
  const applicationSlug = moduleSnapshot?.modules[0]?.applicationSlug ?? "";

  return (
    <FormDialog
      isOpen
      onClose={isSubmitting ? undefined : onClose}
      labelledBy="build-release-dialog-title"
      describedBy="build-release-dialog-description"
      className="max-w-lg"
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
        <FormDialogHeader
          title={`发布 ${build.module} 到${build.version}`}
          titleId="build-release-dialog-title"
          descriptionId="build-release-dialog-description"
          description={`构建 ${build.number}，运行时 ${build.runtimeVersion}`}
        />

        <FormDialogBody className="space-y-5">
          <ReleaseAudienceFields control={control} errors={errors} idPrefix="build-release" />

          <section className="space-y-1.5">
            <h3 className="mb-2 font-medium text-sm">要发布的代码</h3>
            <CommitCard commit={build.commit} />
            {releaseType === "full" ? (
              <MainlineReleaseNotice branch={build.branch} defaultBranch={build.defaultBranch} />
            ) : null}
            <ReleaseCommitDiff
              branch={build.branch}
              buildId={build.id}
              commitSha={build.commitSha}
              moduleId={build.moduleId}
              online={activeFullRelease}
            />
          </section>

          <Controller
            control={control}
            name="channel"
            render={({ field }) => (
              <ReleaseChannelField
                applicationSlug={applicationSlug}
                id="build-release-channel"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          <Controller
            control={control}
            name="updateMode"
            render={({ field }) => (
              <ReleaseUpdateModeField
                id="build-release-update-mode"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </FormDialogBody>

        <FormDialogFooter
          message={
            isDuplicateFullRelease || isRollbackFullRelease || submitError ? (
              <>
                {" "}
                {isDuplicateFullRelease ? (
                  <Alert variant="warning">这个构建已经是线上全量，不需要再发布。</Alert>
                ) : null}
                {isRollbackFullRelease ? (
                  <Alert variant="warning">
                    线上是更新的构建 {activeFullRelease?.buildNumber}，发布这个构建等于回退。
                  </Alert>
                ) : null}
                {submitError ? <Alert variant="danger">{submitError}</Alert> : null}
              </>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button type="submit" disabled={isSubmitting || isDuplicateFullRelease}>
            {isSubmitting ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                发布中
              </>
            ) : releaseType === "full" ? (
              "发布给全部用户"
            ) : (
              "开始灰度"
            )}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
