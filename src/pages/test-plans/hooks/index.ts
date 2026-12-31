import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  fetchTestPlanDetail,
  fetchTestPlans,
  TestPlanAPIError,
  type TestPlanDetail,
  type TestPlanMemberConflict,
  type TestPlanMutationResult,
  type TestPlanRef,
  testPlanDetailQueryKey,
  testPlansQueryKey,
  testPlansRootQueryKey,
} from "../api";
import { pendingBuildRefetchMs } from "../constants";
import type { TestPlanListFilters } from "../types";

/** 应用下全部进行中的提测单，带条目和成员。有条目在等构建时轮询，构建成功后自动更新。 */
export function useOpenTestPlans(applicationId: string) {
  const filters: TestPlanListFilters = { applicationId, environment: "", status: "open" };
  const list = useQuery({
    enabled: Boolean(applicationId),
    queryFn: () => fetchTestPlans(filters),
    queryKey: testPlansQueryKey(filters),
  });
  // 列表接口不返回条目和成员，需要逐张读详情。
  const details = useQueries({
    queries: (list.data?.testPlans ?? []).map((plan) => ({
      queryFn: () => fetchTestPlanDetail(plan.id),
      queryKey: testPlanDetailQueryKey(plan.id),
      refetchInterval: (query: { state: { data?: TestPlanDetail } }) =>
        query.state.data?.items.some((item) => !item.buildRecordId) ? pendingBuildRefetchMs : false,
    })),
  });

  return {
    error: list.error ?? details.find((detail) => detail.error)?.error ?? null,
    isLoading: list.isLoading || details.some((detail) => detail.isLoading),
    testPlans: details
      .flatMap((detail) => detail.data ?? [])
      .filter((detail) => detail.testPlan.status === "open"),
  };
}

type TestPlanAction = (
  resolveConflicts: boolean,
) => Promise<TestPlanDetail | TestPlanMutationResult>;

type PendingConflict = {
  action: TestPlanAction;
  conflicts: TestPlanMemberConflict[];
  onDone?: () => void;
};

/**
 * 提测单写操作的统一执行：成功后刷新详情和列表；遇到成员冲突时先不改任何数据，
 * 返回冲突清单交给确认弹窗，用户确认后带 resolveConflicts 重新提交。
 */
export function useTestPlanAction(planId: string) {
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  // 分支被占用时占用它的提测单，错误提示里给出跳转。
  const [errorPlan, setErrorPlan] = useState<TestPlanRef | null>(null);
  const [notice, setNotice] = useState("");
  const [pendingConflict, setPendingConflict] = useState<PendingConflict | null>(null);

  const finish = (result: TestPlanDetail | TestPlanMutationResult) => {
    queryClient.setQueryData(testPlanDetailQueryKey(planId), result);
    // 其他提测单可能因为冲突被移出了成员，一并刷新列表和详情。
    void queryClient.invalidateQueries({ queryKey: testPlansRootQueryKey });
    if ("removed" in result && result.removed.length > 0) {
      setNotice(
        result.removed.map((item) => `${item.userId} 已从「${item.testPlan.name}」移出`).join("；"),
      );
    }
  };

  const execute = async (
    action: TestPlanAction,
    resolveConflicts: boolean,
    onDone?: () => void,
  ) => {
    setError("");
    setErrorPlan(null);
    setIsPending(true);
    try {
      finish(await action(resolveConflicts));
      onDone?.();
      return true;
    } catch (cause) {
      const conflicts = cause instanceof TestPlanAPIError ? cause.memberConflicts : null;
      if (conflicts && !resolveConflicts) {
        setPendingConflict({ action, conflicts, onDone });
      } else {
        setError(cause instanceof Error ? cause.message : "操作失败，请稍后重试");
        setErrorPlan(cause instanceof TestPlanAPIError ? cause.branchInUseBy : null);
      }
      return false;
    } finally {
      setIsPending(false);
    }
  };

  return {
    error,
    errorPlan,
    isPending,
    notice,
    pendingConflict,
    clearError: () => {
      setError("");
      setErrorPlan(null);
    },
    clearNotice: () => setNotice(""),
    run: (action: TestPlanAction, onDone?: () => void) => execute(action, false, onDone),
    cancelConflict: () => setPendingConflict(null),
    confirmConflict: async () => {
      if (!pendingConflict) {
        return;
      }
      const { action, onDone } = pendingConflict;
      setPendingConflict(null);
      await execute(action, true, onDone);
    },
  };
}
