import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { resolveReleaseRoute } from "@/api/releases";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { TestPlanDetail } from "../api";

type AccountLookupProps = {
  environmentId: string;
  moduleId: string;
  runtimeVersion: string;
  testPlans: TestPlanDetail[];
};

/** 查一个账号在这个模块上会拿到哪个版本：提测单优先，其次是灰度，最后是全量。 */
export function AccountLookup({
  environmentId,
  moduleId,
  runtimeVersion,
  testPlans,
}: AccountLookupProps) {
  const lookup = useMutation({
    mutationFn: async (userId: string) => {
      const plan = testPlans.find(
        ({ items, members }) =>
          members.some((member) => member.userId === userId) &&
          items.some((item) => item.moduleId === moduleId && item.buildRecordId),
      );
      const item = plan?.items.find((entry) => entry.moduleId === moduleId);
      if (plan && item) {
        return `${userId} 在提测单「${plan.testPlan.name}」里，拿到构建 ${item.buildNumber}。`;
      }
      const route = await resolveReleaseRoute({
        environment: environmentId,
        moduleId,
        runtimeVersion,
        userId,
      });
      if (!route) return `${userId} 拿到的是 App 内置版本，这里还没有发布。`;
      return route.routeType === "percentage"
        ? `${userId} 命中了灰度，拿到灰度版本。`
        : `${userId} 拿到的是全量版本。`;
    },
  });
  const { handleSubmit, register } = useForm({ defaultValues: { userId: "" } });

  return (
    <form
      onSubmit={handleSubmit(({ userId }) => {
        if (userId.trim()) lookup.mutate(userId.trim());
      })}
    >
      <div className="flex gap-2">
        <Input
          aria-label="要查的账号"
          autoComplete="off"
          placeholder="输入账号，查会拿到哪个版本"
          {...register("userId", { onChange: () => lookup.reset() })}
        />
        <Button className="h-10" loading={lookup.isPending} type="submit" variant="outline">
          查询
        </Button>
      </div>
      <p aria-live="polite" className="m-0 mt-1.5 px-1 text-muted-foreground text-xs empty:hidden">
        {lookup.error ? lookup.error.message : lookup.data}
      </p>
    </form>
  );
}
