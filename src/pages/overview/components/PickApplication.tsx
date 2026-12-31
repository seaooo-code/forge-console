import { useQuery } from "@tanstack/react-query";

import { applicationScopeOptionsQueryKey, fetchApplicationScopeOptions } from "@/api/applications";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";

import { useSetupProgress } from "../hooks";
import { CreateApplicationGuide } from "./CreateApplicationGuide";

type PickApplicationProps = {
  onCreateApplication: () => void;
  onCreateEnvironment: () => void;
  onCreateStorage: () => void;
};

/** 还没选应用时的线上现状：选一个应用；平台里一个应用都没有时给出起步清单。 */
export function PickApplication({
  onCreateApplication,
  onCreateEnvironment,
  onCreateStorage,
}: PickApplicationProps) {
  const setApplicationId = useApplicationScopeStore((state) => state.setApplicationId);
  const { can } = usePermission();
  const { isReady, ...progress } = useSetupProgress();
  const { data: applications = [], isSuccess } = useQuery({
    queryFn: fetchApplicationScopeOptions,
    queryKey: applicationScopeOptionsQueryKey,
  });

  if (isSuccess && applications.length === 0) {
    return (
      <CreateApplicationGuide
        capabilities={{
          application: can("application:create"),
          environment: can("environment:manage"),
          storage: can("storage:manage"),
        }}
        isReady={isReady}
        onCreateApplication={onCreateApplication}
        onCreateEnvironment={onCreateEnvironment}
        onCreateStorage={onCreateStorage}
        progress={progress}
      />
    );
  }

  return (
    <div className="grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
      {applications.map((application) => (
        <Button
          key={application.id}
          variant="ghost"
          onClick={() => setApplicationId(application.id)}
          className="h-auto justify-start gap-3 whitespace-normal rounded-xl bg-card px-4 py-3.5 text-left"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            {application.name.slice(0, 1)}
          </span>
          <span className="min-w-0">
            <span className="block truncate">{application.name}</span>
            <span className="block truncate font-normal text-muted-foreground text-xs">
              {application.moduleCount} 个模块，{application.slug}
            </span>
          </span>
        </Button>
      ))}
    </div>
  );
}
