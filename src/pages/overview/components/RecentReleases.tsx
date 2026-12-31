import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { EnvironmentLabel } from "@/components/common/EnvironmentIcon";
import type { RuntimeEnvironment } from "@/pages/environments";
import { relativeTime } from "@/utils";

import { useRecentReleases } from "../hooks";
import { releaseName } from "../utils";

type RecentReleasesProps = {
  applicationId: string;
  environments: RuntimeEnvironment[];
};

export function RecentReleases({ applicationId, environments }: RecentReleasesProps) {
  const { data } = useRecentReleases(applicationId);
  const records = data?.records ?? [];
  if (records.length === 0) return null;

  return (
    <section aria-label="最近发布" className="mt-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="m-0 font-semibold text-base">最近发布</h2>
        <Link
          className="-mr-1 inline-flex h-9 items-center gap-0.5 rounded-full px-1 text-muted-foreground text-sm hover:text-foreground max-lg:h-11"
          to="/release-records"
        >
          全部
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {records.map((release) => {
          const environment = environments.find((item) => item.id === release.environment);
          const kind = release.releaseType === "full" ? "全量" : `灰度 ${release.grayPercentage}%`;
          return (
            <Link
              key={release.id}
              className="flex min-w-0 items-center gap-2.5 rounded-xl bg-card max-lg:nth-[n+4]:hidden px-3.5 py-2.5 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
              to={`/release-records/${encodeURIComponent(release.id)}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-sm">{releaseName(release)}</span>
                <span className="block truncate text-muted-foreground text-xs">
                  {release.module}，{kind}，{relativeTime(release.createdAtRaw)}
                </span>
              </span>
              {environment ? (
                <EnvironmentLabel className="text-sm" environment={environment} />
              ) : (
                <span className="text-muted-foreground text-sm">{release.environmentName}</span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
