import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { applicationScopeOptionsQueryKey, fetchApplicationScopeOptions } from "@/api/applications";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";

/** 全站共用的「当前应用」。页面通过 URL 的 applicationId 与 store 同步，这里两处一起改。 */
export function ApplicationSwitcher({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const applicationId = useApplicationScopeStore((state) => state.applicationId);
  const setApplicationId = useApplicationScopeStore((state) => state.setApplicationId);
  const { data: applications = [] } = useQuery({
    queryFn: fetchApplicationScopeOptions,
    queryKey: applicationScopeOptionsQueryKey,
  });
  const current = applications.find((application) => application.id === applicationId);

  const select = (nextApplicationId: string) => {
    setApplicationId(nextApplicationId);
    // 换应用后，按模块的筛选和页码不再有意义。
    if (["applicationId", "moduleId", "page"].some((key) => searchParams.has(key))) {
      setSearchParams(
        (params) => {
          const next = new URLSearchParams(params);
          next.delete("applicationId");
          next.delete("moduleId");
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          type="button"
          aria-label={`当前应用：${current?.name ?? "全部应用"}，点击切换`}
          className={cn("h-8 min-w-0 shrink gap-1 px-2.5", className)}
        >
          <span className="truncate">{current?.name ?? "全部应用"}</span>
          <ChevronDown className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-96 w-60 overflow-y-auto p-1.5" sideOffset={6}>
        {[{ id: "", name: "全部应用", slug: "" }, ...applications].map((application) => {
          const selected = application.id === applicationId;
          return (
            <Button
              key={application.id || "all"}
              variant="ghost"
              type="button"
              aria-current={selected || undefined}
              onClick={() => select(application.id)}
              className={cn(
                "h-10 w-full justify-start gap-2 rounded-xl px-3",
                !selected && "font-normal",
              )}
            >
              <span className="min-w-0 flex-1 truncate text-left">{application.name}</span>
              {selected ? <Check /> : null}
            </Button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
