import { CircleCheck, Info, Percent, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { CommitComparison } from "@/components/common/CommitComparison";
import { CommitLink } from "@/components/common/CommitInfo";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MainlineReleaseNotice } from "@/components/common/MainlineReleaseNotice";
import { ReleaseUpdateModeField } from "@/components/common/ReleaseUpdateModeField";
import { StatusChip } from "@/components/common/StatusChip";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { BuildRunRecord } from "@/types/builds";
import { relativeTime } from "@/utils";

import { useReleaseBuild, useStopRelease } from "../hooks";
import type {
  CellActions,
  CellState,
  ModuleRow,
  OverviewModel,
  ReleaseComposerForm,
} from "../types";
import { buildName, findReleaseBlocker, releaseName } from "../utils";
import { PercentageField } from "./PercentageField";
import { ReleaseBlockedNotice } from "./ReleaseBlockedNotice";
import { VersionRow } from "./VersionRow";

type ReleaseFormProps = {
  actions: CellActions;
  build: BuildRunRecord;
  environment: RuntimeEnvironment;
  model: OverviewModel;
  row: ModuleRow;
  state: CellState;
  testPlanCount: number;
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onNotice: (text: string) => void;
  onReleased: (text: string) => void;
};

/** 发布一个构建：发给谁、什么时候生效、比线上多了哪些提交、会影响谁。 */
export function ReleaseForm({
  actions,
  build,
  environment,
  model,
  onCancel,
  onDirtyChange,
  onNotice,
  onReleased,
  row,
  state,
  testPlanCount,
}: ReleaseFormProps) {
  const { module } = row;
  const { full, percentage } = state;
  const releaseBuild = useReleaseBuild();
  const stopRelease = useStopRelease();
  const [isStopping, setIsStopping] = useState(false);
  const { control, formState, handleSubmit, watch } = useForm<ReleaseComposerForm>({
    defaultValues: { grayPercentage: 10, kind: "full", updateMode: "" },
  });
  const form = watch();
  const blocker = findReleaseBlocker(build, model);
  const cellKey = {
    environment: environment.id,
    moduleId: module.id,
    runtimeVersion: build.runtimeVersion,
  };

  useEffect(() => {
    onDirtyChange(formState.isDirty);
    return () => onDirtyChange(false);
  }, [formState.isDirty, onDirtyChange]);

  const submit = handleSubmit((values) =>
    releaseBuild.mutate(
      { buildId: build.id, form: values },
      {
        onSuccess: () =>
          onReleased(
            values.kind === "full"
              ? `${module.name} 已发布到${environment.name}`
              : `${module.name} 在${environment.name}开始灰度 ${values.grayPercentage}%`,
          ),
      },
    ),
  );

  let impact = `${environment.name}环境 ${form.grayPercentage}% 的用户会拿到这个版本，其余${full ? "继续用现在的全量版本" : "仍用 App 内置版本"}。`;
  if (form.kind === "full") {
    impact = `${environment.name}环境的全部用户都会${full ? "换成" : "开始使用"}这个版本。`;
    if (percentage) impact += "正在进行的灰度会同时结束。";
  }
  if (testPlanCount) impact += "提测单里的账号不受影响。";

  const comparison = full ? (
    <CommitComparison
      from={full.release.commit.sha}
      fromLabel="现在线上"
      moduleId={module.id}
      to={build.commitSha}
      toLabel="这个构建"
    />
  ) : null;

  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={submit}>
      <section className="rounded-xl bg-background px-4 py-1.5">
        <VersionRow
          meta={`构建 ${build.number}，${build.branch}，${relativeTime(build.createdAtRaw)}`}
          name={buildName(build)}
        >
          <CommitLink commit={build.commit} />
        </VersionRow>
      </section>

      {blocker ? (
        <>
          <ReleaseBlockedNotice
            actions={actions}
            blocker={blocker}
            cellKey={cellKey}
            environment={environment}
            module={module}
          />
          {comparison}
        </>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h3 className="m-0 font-medium text-muted-foreground text-xs">发布给谁</h3>
            <Controller
              control={control}
              name="kind"
              render={({ field }) => (
                <Tabs onValueChange={field.onChange} value={field.value}>
                  <TabsList aria-label="发布给谁" className="w-full">
                    <TabsTrigger value="full">
                      <Users />
                      全部用户
                    </TabsTrigger>
                    <TabsTrigger disabled={Boolean(percentage)} value="percentage">
                      <Percent />
                      先灰度一部分
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            />
            {percentage ? (
              <div className="flex items-center gap-2">
                <p className="m-0 flex-1 text-muted-foreground text-xs">
                  「{releaseName(percentage.release)}」正在灰度，同一时间只能有一个。
                </p>
                <Button
                  onClick={() => setIsStopping(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  停止现在的灰度
                </Button>
              </div>
            ) : null}
            {form.kind === "percentage" ? (
              <Controller
                control={control}
                name="grayPercentage"
                render={({ field }) => (
                  <div className="rounded-xl bg-background px-4 pt-1 pb-3">
                    <PercentageField onChange={field.onChange} value={field.value} />
                  </div>
                )}
              />
            ) : null}
          </section>

          <Controller
            control={control}
            name="updateMode"
            render={({ field }) => (
              <ReleaseUpdateModeField
                id="overview-release-update-mode"
                onChange={field.onChange}
                value={field.value}
              />
            )}
          />

          {form.kind === "full" ? (
            <MainlineReleaseNotice
              branch={build.branch}
              defaultBranch={module.defaultBranch ?? ""}
            />
          ) : null}
          {comparison}
          <Compatibility actions={actions} build={build} environment={environment} row={row} />

          <p className="m-0 flex items-start gap-2 rounded-xl bg-secondary px-4 py-3 text-sm">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {impact}
          </p>
          {releaseBuild.error ? <Alert variant="danger">{releaseBuild.error.message}</Alert> : null}
          {/* 提交按钮固定在弹窗底部，提交列表再长也不用先滚到底。 */}
          <div className="sticky -bottom-5 -mx-5 -mb-5 flex gap-2 bg-[var(--card)] px-5 pt-3 pb-5 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6 [&>*]:flex-1">
            <Button onClick={onCancel} size="lg" type="button" variant="outline">
              取消
            </Button>
            <Button loading={releaseBuild.isPending} size="lg" type="submit">
              {form.kind === "full" ? `发布到${environment.name}` : `灰度 ${form.grayPercentage}%`}
            </Button>
          </div>
        </>
      )}

      {percentage ? (
        <ConfirmDialog
          confirmLabel="停止灰度"
          description={`拿到「${releaseName(percentage.release)}」的 ${percentage.release.grayPercentage}% 用户会回到${full ? "全量版本" : " App 内置版本"}。`}
          isOpen={isStopping}
          isPending={stopRelease.isPending}
          title="停止现在的灰度？"
          tone="danger"
          onCancel={() => {
            stopRelease.reset();
            setIsStopping(false);
          }}
          onConfirm={() =>
            stopRelease.mutate(percentage.release.id, {
              onSuccess: () => {
                setIsStopping(false);
                onNotice("灰度已停止");
              },
            })
          }
        >
          {stopRelease.error ? <Alert variant="danger">{stopRelease.error.message}</Alert> : null}
        </ConfirmDialog>
      ) : null}
    </form>
  );
}

/** 没有冲突时说明和谁兼容：业务模块对 Common，Common 对依赖它的模块。 */
function Compatibility({
  actions,
  build,
  environment,
  row,
}: {
  actions: CellActions;
  build: BuildRunRecord;
  environment: RuntimeEnvironment;
  row: ModuleRow;
}) {
  if (row.parent) {
    return (
      <p className="m-0 flex items-center gap-1.5 text-muted-foreground text-xs">
        <CircleCheck aria-hidden="true" className="size-4 text-success" />和{environment.name}线上的{" "}
        {row.parent.name} 兼容
      </p>
    );
  }
  if (row.dependents.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 font-medium text-muted-foreground text-xs">依赖它的模块</h3>
      <div className="rounded-xl bg-background px-4 py-1.5">
        {row.dependents.map((dependent) => {
          const { full, percentage } = actions.stateOf({
            environment: environment.id,
            moduleId: dependent.id,
            runtimeVersion: build.runtimeVersion,
          });
          return (
            <div key={dependent.id} className="flex min-h-10 items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm">
                <span className="font-medium">{dependent.name}</span>
                <span className="ml-2 text-muted-foreground text-xs">{dependent.description}</span>
              </span>
              {full || percentage ? (
                <StatusChip kind="ok">兼容</StatusChip>
              ) : (
                <span className="text-muted-foreground text-xs">还没有发布</span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
