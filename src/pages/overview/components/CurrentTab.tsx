import { useQuery } from "@tanstack/react-query";
import {
  CheckCheck,
  ChevronRight,
  CircleStop,
  Plus,
  Rocket,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { RuntimeEnvironment } from "@/pages/environments";
import { fetchReleaseHealth, releaseHealthQueryKey } from "@/pages/release-records";
import type { TestPlanDetail } from "@/pages/test-plans";
import type { ModuleRecord } from "@/types/modules";
import { relativeTime } from "@/utils";

import { useStopRelease, useUpdateGrayPercentage } from "../hooks";
import type { CellActions, CellKey, CellState, GrayPercentageForm, RouteEntry } from "../types";
import { buildName, releaseName } from "../utils";
import { PercentageField } from "./PercentageField";
import { VersionRow } from "./VersionRow";

type CurrentTabProps = {
  actions: CellActions;
  canCreateBuild: boolean;
  canRelease: boolean;
  canStop: boolean;
  cellKey: CellKey;
  environment: RuntimeEnvironment;
  isBuilding: boolean;
  module: ModuleRecord;
  state: CellState;
  testPlans: TestPlanDetail[];
  onBuild: (branch: string) => void;
  onCreateBuild: () => void;
  onNotice: (text: string) => void;
};

const boxClass = "rounded-xl bg-background px-4 py-2.5";

/** 格子现在是什么版本、有没有失败或进行中的构建，以及可以发布哪些构建。 */
export function CurrentTab(props: CurrentTabProps) {
  const { actions, canCreateBuild, cellKey, environment, isBuilding, module, state } = props;
  const { candidates, failed, full, percentage, running } = state;
  const members = props.testPlans.reduce((total, plan) => total + plan.members.length, 0);

  return (
    <div className="flex flex-col gap-3">
      {failed ? (
        <section className="rounded-xl bg-destructive-soft px-4 py-3">
          <h3 className="m-0 font-medium text-sm">「{buildName(failed)}」构建失败</h3>
          <p className="m-0 text-xs">
            构建 {failed.number}，{relativeTime(failed.createdAtRaw)}
            {full || percentage ? "，线上不受影响" : ""}
          </p>
          <div className="mt-2.5 flex gap-2 [&>*]:flex-1">
            <Button
              className="bg-background"
              onClick={() => actions.openBuild(failed.id)}
              type="button"
              variant="ghost"
            >
              <ScrollText />
              查看日志
            </Button>
            {canCreateBuild ? (
              <Button
                className="bg-background"
                loading={isBuilding}
                onClick={() => props.onBuild(failed.branch)}
                type="button"
                variant="ghost"
              >
                {isBuilding ? null : <RotateCcw />}
                重新构建
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {running.map((build) => (
        <section key={build.id} className={boxClass}>
          <VersionRow
            meta={`构建 ${build.number}，${build.status === "queued" ? "排队中" : "构建中"}，${relativeTime(build.createdAtRaw)}开始`}
            name={build.commit.title || build.branch}
          >
            <Button
              onClick={() => actions.openBuild(build.id)}
              size="sm"
              type="button"
              variant="outline"
            >
              看日志
            </Button>
          </VersionRow>
        </section>
      ))}

      {full || percentage ? (
        <ActiveRoutes {...props} />
      ) : (
        <section className="rounded-xl bg-background px-4 py-3">
          <h3 className="m-0 font-medium text-sm">还没有发布过</h3>
          <p className="m-0 text-muted-foreground text-xs">
            选一个构建发布后，{environment.name}环境的 App 才能拿到 {module.name}。
          </p>
        </section>
      )}

      {props.testPlans.length ? (
        <Button
          className="h-auto min-h-12 justify-start gap-2.5 whitespace-normal rounded-xl bg-background px-4 py-2 text-left font-normal text-sm"
          onClick={() => actions.open(cellKey, "test-plans")}
          type="button"
          variant="ghost"
        >
          <Users />
          <span className="flex-1">
            另外有 {props.testPlans.length} 张提测单，{members} 个账号拿的是其他版本
          </span>
          <ChevronRight />
        </Button>
      ) : null}

      <section>
        <h3 className="m-0 px-4 pt-1 font-semibold text-sm">可发布的构建</h3>
        <div className="px-4 pt-1">
          {candidates.slice(0, 5).map((build, index) => (
            <VersionRow
              key={build.id}
              meta={`构建 ${build.number}，${build.branch}，${relativeTime(build.createdAtRaw)}`}
              name={buildName(build)}
            >
              {props.canRelease ? (
                <Button
                  onClick={() => actions.openRelease(cellKey, build.id)}
                  size="sm"
                  type="button"
                  variant={index === 0 ? "default" : "outline"}
                >
                  <Rocket />
                  发布
                </Button>
              ) : null}
            </VersionRow>
          ))}
          {candidates.length > 5 ? (
            <p className="m-0 py-1 text-muted-foreground text-xs">
              还有 {candidates.length - 5} 个，可以在构建页查看。
            </p>
          ) : null}
          {candidates.length === 0 ? (
            <p className="m-0 text-muted-foreground text-xs">
              {full ? "没有比线上更新的构建。" : "还没有成功的构建。"}
            </p>
          ) : null}
          {candidates.length === 0 && canCreateBuild ? (
            <Button
              className="mt-2.5 w-full"
              onClick={props.onCreateBuild}
              type="button"
              variant="outline"
            >
              <Plus />
              新建构建
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

/** 生效中的全量和灰度，以及对灰度的操作。 */
function ActiveRoutes({ canRelease, canStop, onNotice, state }: CurrentTabProps) {
  const { full, percentage } = state;
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [confirming, setConfirming] = useState<"promote" | "stop" | null>(null);
  const updateGray = useUpdateGrayPercentage();
  const stopRelease = useStopRelease();
  const rate = percentage?.release.grayPercentage ?? 0;

  if (percentage && isAdjusting) {
    return (
      <AdjustPercentage
        entry={percentage}
        hasFull={Boolean(full)}
        onClose={() => setIsAdjusting(false)}
        onNotice={onNotice}
      />
    );
  }

  const mutation = confirming === "promote" ? updateGray : stopRelease;
  const confirm = async () => {
    if (!percentage) return;
    const { id } = percentage.release;
    try {
      // 灰度停掉后这一块可能随之消失，mutate 的 onSuccess 就不会执行，所以在这里等结果。
      if (confirming === "promote") {
        await updateGray.mutateAsync({ grayPercentage: 100, releaseId: id });
        onNotice("灰度已转为全量");
      } else {
        await stopRelease.mutateAsync(id);
        onNotice("灰度已停止");
      }
      setConfirming(null);
    } catch {
      // 错误由确认框读取 mutation.error 显示。
    }
  };
  const close = () => {
    updateGray.reset();
    stopRelease.reset();
    setConfirming(null);
  };

  return (
    <section className={boxClass}>
      {percentage ? (
        <div
          aria-label={`全量 ${100 - rate}%，灰度 ${rate}%`}
          className="my-1.5 flex h-2.5 gap-1"
          role="img"
        >
          <i className="rounded-full bg-route-full-bar" style={{ flex: 100 - rate }} />
          <i className="rounded-full bg-route-percentage-bar" style={{ flex: rate }} />
        </div>
      ) : null}
      {full ? (
        <RouteRow dotClass="bg-route-full-bar" entry={full} kind="全量" share={100 - rate} />
      ) : null}
      {percentage ? (
        <>
          <RouteRow
            dotClass="bg-route-percentage-bar"
            entry={percentage}
            kind="灰度"
            share={rate}
          />
          <GrayHealth entry={percentage} />
          {canRelease || canStop ? (
            <div className="mt-2 mb-1 flex flex-wrap gap-2 [&>*]:flex-1">
              {canRelease ? (
                <>
                  <Button
                    onClick={() => setIsAdjusting(true)}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    <SlidersHorizontal />
                    调整比例
                  </Button>
                  <Button
                    onClick={() => setConfirming("promote")}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    <CheckCheck />
                    转为全量
                  </Button>
                </>
              ) : null}
              {canStop ? (
                <Button
                  onClick={() => setConfirming("stop")}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  <CircleStop />
                  停止灰度
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
      {percentage ? (
        <ConfirmDialog
          confirmLabel={confirming === "promote" ? "转为全量" : "停止灰度"}
          description={
            confirming === "promote"
              ? `「${releaseName(percentage.release)}」现在给 ${rate}% 的用户，转为全量后全部用户都会拿到它${full ? `，「${releaseName(full.release)}」不再下发` : ""}。`
              : `拿到「${releaseName(percentage.release)}」的 ${rate}% 用户会回到${full ? `全量版本「${releaseName(full.release)}」` : " App 内置版本"}。`
          }
          isOpen={confirming !== null}
          isPending={mutation.isPending}
          title={confirming === "promote" ? "把灰度转为全量？" : "停止这次灰度？"}
          tone={confirming === "stop" ? "danger" : "default"}
          onCancel={close}
          onConfirm={confirm}
        >
          {mutation.error ? <Alert variant="danger">{mutation.error.message}</Alert> : null}
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

function RouteRow({
  dotClass,
  entry,
  kind,
  share,
}: {
  dotClass: string;
  entry: RouteEntry;
  kind: string;
  share: number;
}) {
  const { release } = entry;
  return (
    <VersionRow
      dotClass={dotClass}
      meta={
        <>
          {kind}，
          {release.buildNumber ? (
            <Link
              className="underline decoration-foreground/30 underline-offset-4 hover:text-foreground"
              to={`/builds/${encodeURIComponent(release.buildRecordId)}`}
            >
              构建 {release.buildNumber}
            </Link>
          ) : (
            "构建已清理"
          )}
          ，{release.operator}，{relativeTime(release.createdAtRaw)}
        </>
      }
      name={releaseName(release)}
    >
      <b className="font-semibold text-xl tabular-nums">{share}%</b>
    </VersionRow>
  );
}

/** 灰度版本的启动情况和放量计划，帮助决定要不要继续放大。 */
function GrayHealth({ entry }: { entry: RouteEntry }) {
  const { id, rollout } = entry.release;
  const { data: health } = useQuery({
    queryFn: () => fetchReleaseHealth(id),
    queryKey: releaseHealthQueryKey(id),
    retry: false,
  });
  const percent = (rate: number) => `${Number((rate * 100).toFixed(2))}%`;

  let text = "";
  if (health?.status === "no_reports") text = "还没有收到启动数据。";
  else if (health?.status === "insufficient_data") text = "启动数据还不够，暂时判断不了好坏。";
  else if (health) {
    const baseline =
      health.baselineFailureRate === null ? "" : `，全量是 ${percent(health.baselineFailureRate)}`;
    text = `启动失败率 ${percent(health.failureRate)}${baseline}。`;
    if (health.status === "unhealthy") text += "失败偏多，建议停止灰度。";
  }

  return (
    <div className="text-muted-foreground text-xs">
      {text ? (
        <p className={health?.status === "unhealthy" ? "m-0 text-destructive" : "m-0"}>{text}</p>
      ) : null}
      {rollout && rollout.status !== "ended" ? (
        <p className="m-0">
          这次灰度有放量计划：{rollout.steps.map((step) => `${step}%`).join("、")}。
          <Link
            className="text-foreground underline decoration-foreground/30 underline-offset-4"
            to={`/release-records/${encodeURIComponent(id)}`}
          >
            查看计划
          </Link>
        </p>
      ) : null}
    </div>
  );
}

function AdjustPercentage({
  entry,
  hasFull,
  onClose,
  onNotice,
}: {
  entry: RouteEntry;
  hasFull: boolean;
  onClose: () => void;
  onNotice: (text: string) => void;
}) {
  const current = entry.release.grayPercentage;
  const updateGray = useUpdateGrayPercentage();
  const { control, handleSubmit, watch } = useForm<GrayPercentageForm>({
    defaultValues: { grayPercentage: Math.max(1, current) },
  });
  const next = watch("grayPercentage");
  const { rollout } = entry.release;

  let hint = `现在是 ${current}%，保存后才生效。`;
  if (next > current) {
    hint = `从 ${current}% 放大到 ${next}%，新命中的用户会换成灰度版本。`;
  } else if (next < current) {
    hint = `从 ${current}% 缩小到 ${next}%，退出灰度的用户回到${hasFull ? "全量版本" : " App 内置版本"}。`;
  }

  return (
    <form
      className="rounded-xl bg-background px-4 py-3"
      onSubmit={handleSubmit((form) =>
        updateGray.mutate(
          { grayPercentage: form.grayPercentage, releaseId: entry.release.id },
          {
            onSuccess: () => {
              onNotice(`灰度比例已改为 ${form.grayPercentage}%`);
              onClose();
            },
          },
        ),
      )}
    >
      <h3 className="m-0 font-medium text-sm">调整灰度比例</h3>
      <p className="m-0 truncate text-muted-foreground text-xs">{releaseName(entry.release)}</p>
      <Controller
        control={control}
        name="grayPercentage"
        render={({ field }) => <PercentageField onChange={field.onChange} value={field.value} />}
      />
      <p className="m-0 mt-2.5 text-muted-foreground text-xs">
        {hint}
        {rollout?.status === "running" || rollout?.status === "waiting"
          ? "手动调整后，自动放量计划会暂停。"
          : ""}
      </p>
      {updateGray.error ? (
        <Alert className="mt-2.5" variant="danger">
          {updateGray.error.message}
        </Alert>
      ) : null}
      <div className="mt-3 flex gap-2 [&>*]:flex-1">
        <Button onClick={onClose} type="button" variant="secondary">
          取消
        </Button>
        <Button disabled={next === current} loading={updateGray.isPending} type="submit">
          保存比例
        </Button>
      </div>
    </form>
  );
}
