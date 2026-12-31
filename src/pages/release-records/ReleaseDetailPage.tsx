import { ChevronRight, ChevronsUp, Percent, PowerOff, Undo2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";

import { CommitCard } from "@/components/common/CommitInfo";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  ErrorMessage,
  KeyValues,
  PageErrorState,
  PageFrame,
  RecordTile,
  SectionCard,
} from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { updateModeLabels } from "@/constants";
import { usePermission } from "@/hooks/use-permission";
import { EnvironmentName } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";
import { formatTime } from "@/utils";

import { GrayPercentageDialog } from "./components/GrayPercentageDialog";
import { ReleaseStatusBadge } from "./components/ReleaseBadges";
import { ReleaseHealthCard } from "./components/ReleaseHealthCard";
import { ReleaseRolloutCard } from "./components/ReleaseRolloutCard";
import { releaseRecordStatusLabels } from "./constants";
import { useReleaseRecordDetail } from "./hooks";
import { describeReleaseEvent, describeReleaseType } from "./utils";

const parent = { href: "/release-records", label: "发布记录" };

type ReleaseOperation = "adjust" | "deactivate" | "promote" | "rollback";

export function ReleaseDetailPage({ releaseId }: { releaseId: string }) {
  const { canRelease } = usePermission();
  const {
    deactivateMutation,
    error,
    events,
    eventsError,
    grayPercentageMutation,
    health,
    healthError,
    pullStats,
    pullStatsError,
    refetch,
    release,
    rollbackMutation,
    rolloutMutation,
  } = useReleaseRecordDetail(releaseId);
  const [operation, setOperation] = useState<ReleaseOperation | null>(null);
  const note = useForm<{ text: string }>({ defaultValues: { text: "" } });

  if (!release) {
    return (
      <PageFrame parent={parent} scoped title="发布详情">
        {error ? (
          <PageErrorState
            message={error.message}
            onRetry={() => void refetch()}
            title="发布加载失败"
          />
        ) : (
          <div className="h-110 animate-pulse rounded-[22px] bg-card" />
        )}
      </PageFrame>
    );
  }

  const isActive = release.status === "active";
  const isFull = release.releaseType === "full";
  const isPercentage = release.releaseType === "gray" && release.grayStrategy === "percentage";
  const canOperate =
    isActive && canRelease(release.applicationId, release.environmentProtected, "release:rollback");
  const canEdit = isActive && canRelease(release.applicationId, release.environmentProtected);
  const isRolloutLive =
    release.rollout?.status === "running" || release.rollout?.status === "waiting";
  const hasBuild = release.buildNumber > 0;

  const open = (next: ReleaseOperation) => {
    note.reset({ text: "" });
    for (const mutation of [deactivateMutation, rollbackMutation, grayPercentageMutation]) {
      mutation.reset();
    }
    setOperation(next);
  };
  const close = () => setOperation(null);
  const finish = (message: string) => {
    close();
    showToast(message);
  };

  /** 三个需要确认的操作；说明会写进操作记录。 */
  const confirmations = {
    deactivate: {
      confirmLabel: isFull ? "停用" : "停止灰度",
      description: isFull
        ? "停用后不会自动换成别的版本，没有灰度和提测单的用户会回到 App 自带的版本。"
        : `正在使用新版本的 ${release.grayPercentage}% 用户会回到线上全量。`,
      error: deactivateMutation.error,
      isPending: deactivateMutation.isPending,
      noteLabel: "原因（选填）",
      run: () =>
        deactivateMutation.mutate(note.getValues("text").trim(), {
          onSuccess: () => finish(isFull ? "全量发布已停用" : "灰度已停止"),
        }),
      title: isFull ? "停用这条全量发布？" : "停止这条灰度？",
      tone: "danger" as const,
    },
    promote: {
      confirmLabel: "转为全量",
      description: `全部用户都会拿到构建 ${release.buildNumber}，并替换现在的线上全量。`,
      error: grayPercentageMutation.error,
      isPending: grayPercentageMutation.isPending,
      noteLabel: "",
      run: () => grayPercentageMutation.mutate(100, { onSuccess: () => finish("已转为全量发布") }),
      title: "转为全量？",
      tone: "default" as const,
    },
    rollback: {
      confirmLabel: "回退",
      description: "重新发布上一次全量的构建，并结束进行中的灰度。和其他模块不兼容时不会执行。",
      error: rollbackMutation.error,
      isPending: rollbackMutation.isPending,
      noteLabel: "说明（选填）",
      run: () =>
        rollbackMutation.mutate(note.getValues("text").trim(), {
          onSuccess: (created) => {
            close();
            showToast("已回退到上一个版本", {
              href: `/release-records/${encodeURIComponent(created.id)}`,
              label: "查看",
            });
          },
        }),
      title: "回退到上一个版本？",
      tone: "default" as const,
    },
  };
  const confirmation = operation && operation !== "adjust" ? confirmations[operation] : null;

  return (
    <PageFrame
      actions={
        canOperate || (canEdit && isPercentage) ? (
          <>
            {canOperate && (isFull || isPercentage) ? (
              <Button onClick={() => open("deactivate")} size="lg" type="button" variant="outline">
                <PowerOff />
                {isFull ? "停用" : "停止灰度"}
              </Button>
            ) : null}
            {canOperate && isFull ? (
              <Button onClick={() => open("rollback")} size="lg" type="button" variant="outline">
                <Undo2 />
                回退到上一个版本
              </Button>
            ) : null}
            {canEdit && isPercentage ? (
              <>
                <Button onClick={() => open("promote")} size="lg" type="button" variant="outline">
                  <ChevronsUp />
                  转为全量
                </Button>
                <Button onClick={() => open("adjust")} size="lg" type="button">
                  <Percent />
                  调整比例
                </Button>
              </>
            ) : null}
          </>
        ) : undefined
      }
      parent={parent}
      scoped
      summary={[
        release.commit.title,
        hasBuild ? `构建 ${release.buildNumber}` : "构建已清理",
        describeReleaseType(release),
        releaseRecordStatusLabels[release.status],
      ]
        .filter(Boolean)
        .join("，")}
      title={`${release.module} 到${release.environmentName}`}
    >
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-4">
        <div className="grid min-w-0 gap-3">
          {release.rollout ? (
            <ReleaseRolloutCard
              canEdit={canEdit}
              error={rolloutMutation.error?.message ?? ""}
              isPending={rolloutMutation.isPending}
              onAction={(action) => rolloutMutation.mutate(action)}
              rollout={release.rollout}
            />
          ) : null}
          <SectionCard title="发布的代码">
            {release.description ? (
              <p className="m-0 mb-3 whitespace-pre-wrap text-sm">{release.description}</p>
            ) : null}
            <CommitCard className="bg-background" commit={release.commit} />
          </SectionCard>
          <SectionCard title="操作记录">
            {eventsError ? (
              <ErrorMessage error={eventsError} />
            ) : !events ? (
              <div className="h-16 animate-pulse rounded-lg bg-background" />
            ) : events.length === 0 ? (
              <p className="m-0 text-muted-foreground text-sm">没有操作记录。</p>
            ) : (
              <ol className="m-0 grid list-none gap-4 p-0">
                {events.map((event) => (
                  <li key={event.id}>
                    <span className="block font-medium text-sm">{describeReleaseEvent(event)}</span>
                    <span className="block text-muted-foreground text-sm">
                      {event.actor}，{event.createdAt}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
        </div>

        <aside className="grid min-w-0 gap-3">
          <SectionCard>
            <KeyValues
              items={[
                {
                  label: "状态",
                  value: <ReleaseStatusBadge className="bg-background" release={release} />,
                },
                {
                  label: "环境",
                  value: (
                    <EnvironmentName
                      environmentId={release.environment}
                      fallback={release.environmentName}
                    />
                  ),
                },
                { label: "方式", value: describeReleaseType(release) },
                { label: "渠道", value: release.channel || "默认渠道" },
                { label: "生效方式", value: updateModeLabels[release.updateMode] },
                { label: "运行时", value: release.runtimeVersion },
                { label: "操作人", value: release.operator },
                { label: "发布时间", value: formatTime(release.createdAtRaw) },
              ]}
            />
          </SectionCard>
          <ReleaseHealthCard error={healthError} health={health} />
          <SectionCard description="App 拉取这个构建的次数" title="近 7 天拉取">
            {pullStatsError ? (
              <ErrorMessage error={pullStatsError} />
            ) : !pullStats ? (
              <div className="h-16 animate-pulse rounded-lg bg-background" />
            ) : pullStats.days.length === 0 ? (
              <p className="m-0 text-sm">近 7 天没有 App 拉取过。</p>
            ) : (
              <dl className="m-0 grid gap-2 text-sm">
                <div className="flex items-baseline justify-between">
                  <dt>一共</dt>
                  <dd className="m-0 font-semibold text-xl tabular-nums">
                    {pullStats.total.toLocaleString()}
                  </dd>
                </div>
                {pullStats.days.map((day) => (
                  <div key={day.day} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground tabular-nums">{day.day}</dt>
                    <dd className="m-0 tabular-nums">{day.total.toLocaleString()}</dd>
                  </div>
                ))}
              </dl>
            )}
          </SectionCard>
          {hasBuild ? (
            <Link
              className="flex min-h-14 items-center gap-3 rounded-[22px] bg-card px-4 py-3 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
              to={`/builds/${encodeURIComponent(release.buildRecordId)}`}
            >
              <RecordTile className="bg-background">{release.buildNumber}</RecordTile>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-sm">查看这个构建</span>
                <span className="block truncate text-muted-foreground text-sm">
                  {[release.buildBranch, release.commit.sha.slice(0, 7)].filter(Boolean).join("，")}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          ) : null}
        </aside>
      </div>

      {operation === "adjust" ? (
        <GrayPercentageDialog
          current={release.grayPercentage}
          error={grayPercentageMutation.error?.message ?? ""}
          hasRollout={isRolloutLive}
          isSubmitting={grayPercentageMutation.isPending}
          onClose={close}
          onSubmit={(grayPercentage) =>
            grayPercentageMutation.mutate(grayPercentage, {
              onSuccess: () => finish(`灰度比例已调到 ${grayPercentage}%`),
            })
          }
        />
      ) : null}
      {confirmation ? (
        <ConfirmDialog
          confirmLabel={confirmation.confirmLabel}
          description={confirmation.description}
          isOpen
          isPending={confirmation.isPending}
          onCancel={close}
          onConfirm={confirmation.run}
          title={confirmation.title}
          tone={confirmation.tone}
        >
          {confirmation.noteLabel ? (
            <div className="mt-4 grid gap-1.5">
              <label className="font-medium text-sm" htmlFor="release-operation-text">
                {confirmation.noteLabel}
              </label>
              <Textarea
                id="release-operation-text"
                maxLength={200}
                placeholder="会写进操作记录"
                {...note.register("text")}
              />
            </div>
          ) : null}
          {confirmation.error ? (
            <Alert className="mt-3" variant="danger">
              {confirmation.error.message}
            </Alert>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </PageFrame>
  );
}
