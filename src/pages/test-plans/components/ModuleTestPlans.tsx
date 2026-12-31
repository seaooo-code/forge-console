import { ChevronRight, GitBranch, Package, Pin, RefreshCw, Users, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";

import { StatusChip } from "@/components/common/StatusChip";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ModuleRecord } from "@/types/modules";

import {
  addTestPlanMembers,
  deleteTestPlanItem,
  removeTestPlanMember,
  setTestPlanItem,
  type TestPlanDetail,
  type TestPlanItemRecord,
} from "../api";
import { useTestPlanAction } from "../hooks";
import type { TestPlanMemberFormState } from "../types";
import { formatRemaining, parseTestPlanMembers } from "../utils";
import { AccountLookup } from "./AccountLookup";
import { ModuleTestPlanForm } from "./ModuleTestPlanForm";
import { TestPlanConflictDialog } from "./TestPlanConflictDialog";

type ModuleTestPlansProps = {
  canCreateBuild: boolean;
  environment: RuntimeEnvironment;
  isBuilding: boolean;
  module: ModuleRecord;
  /** 应用下全部进行中的提测单，用来提示分支被占用。 */
  openTestPlans: TestPlanDetail[];
  runtimeVersion: string;
  /** 当前模块、环境下要展示的提测单。 */
  testPlans: TestPlanDetail[];
  onBuild: (branch: string) => void;
  onDirtyChange: (isDirty: boolean) => void;
  onNotice: (text: string) => void;
};

/** 某个模块在某个环境下的提测单：看每张单用哪个构建、有哪些账号，并就地增减。 */
export function ModuleTestPlans(props: ModuleTestPlansProps) {
  const { environment, module, onDirtyChange, onNotice, openTestPlans, runtimeVersion, testPlans } =
    props;
  const [isCreating, setIsCreating] = useState(false);
  const [expandedId, setExpandedId] = useState(
    testPlans.length === 1 ? testPlans[0].testPlan.id : "",
  );

  if (!environment.allowTestPlans) {
    return (
      <div className="flex flex-col items-center gap-2 px-3 py-9 text-center">
        <h3 className="m-0 font-semibold text-base">{environment.name}没有开放提测单</h3>
        <p className="m-0 text-muted-foreground text-sm">
          想先给一部分用户，可以用灰度发布。要开放提测单，在环境设置里打开。
        </p>
        <Button asChild className="mt-2" variant="outline">
          <Link to="/environments">去环境设置</Link>
        </Button>
      </div>
    );
  }

  if (isCreating) {
    const close = () => {
      onDirtyChange(false);
      setIsCreating(false);
    };
    return (
      <ModuleTestPlanForm
        environment={environment}
        module={module}
        openTestPlans={openTestPlans}
        onCancel={close}
        onCreated={(plan) => {
          close();
          setExpandedId(plan.id);
          onNotice(`提测单「${plan.name}」已创建`);
        }}
        onDirtyChange={onDirtyChange}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <AccountLookup
        environmentId={environment.id}
        moduleId={module.id}
        runtimeVersion={runtimeVersion}
        testPlans={testPlans}
      />
      {testPlans.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-3 py-6 text-center">
          <h3 className="m-0 font-semibold text-base">还没有提测单</h3>
          <p className="m-0 max-w-xs text-balance text-muted-foreground text-sm">
            把测试账号加进来，他们就能先拿到某个分支的构建，不影响其他人。
          </p>
        </div>
      ) : (
        testPlans.map((detail) => {
          const item = detail.items.find((entry) => entry.moduleId === module.id);
          const { id } = detail.testPlan;
          return item ? (
            <TestPlanRow
              key={id}
              {...props}
              detail={detail}
              expanded={expandedId === id}
              item={item}
              onToggle={() => setExpandedId(expandedId === id ? "" : id)}
            />
          ) : null;
        })
      )}
      <Button
        className="mt-1"
        onClick={() => setIsCreating(true)}
        type="button"
        variant={testPlans.length ? "outline" : "default"}
      >
        新建提测单
      </Button>
      <p className="m-0 px-1 text-muted-foreground text-xs">
        在{environment.name}环境，同一个账号在同一个模块只能属于一张提测单。
      </p>
    </div>
  );
}

type TestPlanRowProps = ModuleTestPlansProps & {
  detail: TestPlanDetail;
  expanded: boolean;
  item: TestPlanItemRecord;
  onToggle: () => void;
};

function TestPlanRow({
  canCreateBuild,
  detail,
  environment,
  expanded,
  isBuilding,
  item,
  module,
  onBuild,
  onNotice,
  onToggle,
}: TestPlanRowProps) {
  const { members, testPlan } = detail;
  const [isStopping, setIsStopping] = useState(false);
  const action = useTestPlanAction(testPlan.id);
  const { formState, handleSubmit, register, reset, setError } = useForm<TestPlanMemberFormState>({
    defaultValues: { text: "" },
  });
  const isReady = Boolean(item.buildRecordId);

  const addMembers = handleSubmit(async ({ text }) => {
    const parsed = parseTestPlanMembers(text);
    if (parsed.members.length === 0) {
      setError("text", {
        message: parsed.invalidLines.length ? "账号只能用字母、数字和 . _ -" : "先填要添加的账号",
      });
      return;
    }
    await action.run(
      (resolveConflicts) =>
        addTestPlanMembers(testPlan.id, { members: parsed.members, resolveConflicts }),
      () => {
        reset({ text: "" });
        onNotice(`已加入 ${parsed.members.length} 个账号`);
      },
    );
  });

  const changeMode = (mode: string) =>
    action.run((resolveConflicts) =>
      setTestPlanItem(testPlan.id, module.id, {
        branch: item.branch,
        buildRecordId: mode === "pinned" ? item.buildRecordId : undefined,
        mode: mode === "pinned" ? "pinned" : "follow",
        resolveConflicts,
      }),
    );

  return (
    <section className="rounded-xl bg-background">
      <Button
        aria-expanded={expanded}
        className="h-auto min-h-14 w-full justify-start gap-2.5 whitespace-normal rounded-xl py-2.5 pr-3 pl-4 text-left"
        onClick={onToggle}
        type="button"
        variant="ghost"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate">{testPlan.name}</span>
          <span className="block truncate font-normal text-muted-foreground text-xs">
            {isReady ? item.commitTitle || `构建 ${item.buildNumber}` : "还在等构建"}
          </span>
        </span>
        {isReady ? null : <StatusChip kind="none">等待构建</StatusChip>}
        <span className="inline-flex items-center gap-1 font-normal text-muted-foreground text-xs">
          <Users aria-hidden="true" className="size-3.5" />
          {members.length} 人
        </span>
        <ChevronRight
          aria-hidden="true"
          className={cn("transition-transform", expanded && "rotate-90")}
        />
      </Button>

      {expanded ? (
        <div className="flex flex-col gap-3 px-4 pt-1 pb-4 text-sm">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <GitBranch aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="break-all">{item.branch}</span>
            </span>
            {isReady ? (
              <Link
                className="inline-flex items-center gap-1.5 underline decoration-foreground/30 underline-offset-4"
                to={`/builds/${encodeURIComponent(item.buildRecordId)}`}
              >
                <Package aria-hidden="true" className="size-3.5" />
                构建 {item.buildNumber}
              </Link>
            ) : null}
          </div>

          {isReady ? (
            <div>
              <Tabs onValueChange={(mode) => void changeMode(mode)} value={item.mode}>
                <TabsList aria-label="版本更新方式" className="w-full">
                  <TabsTrigger disabled={action.isPending} value="follow">
                    <RefreshCw className="max-sm:hidden" />
                    跟随最新构建
                  </TabsTrigger>
                  <TabsTrigger disabled={action.isPending} value="pinned">
                    <Pin className="max-sm:hidden" />
                    固定这个版本
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <p className="m-0 mt-1.5 text-muted-foreground text-xs">
                {item.mode === "follow"
                  ? "这个分支有新的成功构建时，名单里的人自动换过去。"
                  : "以后有新构建也不会变，适合回归测试。"}
              </p>
            </div>
          ) : (
            <div>
              <p className="m-0 text-muted-foreground text-xs">
                这个分支在{environment.name}
                环境还没有成功的构建，名单里的人暂时拿正常版本。构建成功后会自动换过去。
              </p>
              {canCreateBuild ? (
                <Button
                  className="mt-2"
                  loading={isBuilding}
                  onClick={() => onBuild(item.branch)}
                  type="button"
                  variant="outline"
                >
                  现在构建
                </Button>
              ) : null}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h4 className="m-0 font-medium text-sm">账号</h4>
            {members.length ? (
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="inline-flex h-8 max-w-full items-center rounded-full bg-secondary pl-3 text-xs max-lg:h-11"
                  >
                    <span className="truncate font-medium tabular-nums">{member.userId}</span>
                    {member.note ? (
                      <span className="ml-1.5 truncate text-muted-foreground">{member.note}</span>
                    ) : null}
                    <Button
                      aria-label={`移出 ${member.userId}`}
                      className="size-8 p-0"
                      disabled={action.isPending}
                      onClick={() =>
                        void action.run(
                          () => removeTestPlanMember(testPlan.id, member.userId),
                          () => onNotice(`${member.userId} 已移出`),
                        )
                      }
                      type="button"
                      variant="ghost"
                    >
                      <X className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-muted-foreground text-xs">还没有账号</p>
            )}
            <form className="flex gap-2" onSubmit={addMembers}>
              <Input
                aria-invalid={Boolean(formState.errors.text)}
                aria-label="添加账号"
                autoComplete="off"
                placeholder="1001，多个用逗号隔开"
                {...register("text")}
              />
              <Button className="h-10" loading={action.isPending} type="submit" variant="outline">
                添加
              </Button>
            </form>
            {formState.errors.text ? (
              <p className="m-0 text-destructive text-xs" role="alert">
                {formState.errors.text.message}
              </p>
            ) : null}
          </div>

          {action.notice ? <Alert variant="info">{action.notice}</Alert> : null}
          {action.error ? <Alert variant="danger">{action.error}</Alert> : null}

          {isStopping ? (
            <Alert variant="warning">
              <p className="m-0">
                名单里的 {members.length} 个人会在 {module.name} 上换回正常版本。
                {detail.items.length > 1 ? "这张提测单在其他模块继续生效。" : ""}
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  onClick={() => setIsStopping(false)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  取消
                </Button>
                <Button
                  loading={action.isPending}
                  onClick={() =>
                    void action.run(
                      () => deleteTestPlanItem(testPlan.id, module.id),
                      () => onNotice(`「${testPlan.name}」已在 ${module.name} 停用`),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  确认停用
                </Button>
              </div>
            </Alert>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">
                {testPlan.createdBy}创建，{formatRemaining(testPlan.expiresAt) || "已到期"}
              </span>
              <span className="flex gap-1.5">
                <Button asChild size="sm" variant="ghost">
                  <Link to={`/test-plans/${encodeURIComponent(testPlan.id)}`}>打开提测单</Link>
                </Button>
                <Button
                  onClick={() => setIsStopping(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  停用
                </Button>
              </span>
            </div>
          )}
        </div>
      ) : null}

      <TestPlanConflictDialog
        conflicts={action.pendingConflict?.conflicts ?? null}
        isPending={action.isPending}
        moduleNames={Object.fromEntries(
          detail.items.map((entry) => [entry.moduleId, entry.moduleName]),
        )}
        onCancel={action.cancelConflict}
        onConfirm={() => void action.confirmConflict()}
      />
    </section>
  );
}
