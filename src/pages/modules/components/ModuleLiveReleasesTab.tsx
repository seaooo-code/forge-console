import { Rocket } from "lucide-react";
import { Link } from "react-router";

import { PageEmptyState, RecordTile } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { EnvironmentName } from "@/pages/environments";
import { type ReleasePointerRecord, ReleaseStatusBadge } from "@/pages/release-records";
import { relativeTime } from "@/utils";

/** 这个模块现在各环境里生效的发布。 */
export function ModuleLiveReleasesTab({
  releases,
}: {
  releases: ReleasePointerRecord[] | undefined;
}) {
  if (!releases) return <div className="h-60 animate-pulse rounded-[22px] bg-card" />;
  if (!releases.length) {
    return (
      <PageEmptyState
        description="构建成功后，发布到环境里才会生效。"
        icon={Rocket}
        title="现在没有生效的发布"
      />
    );
  }
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {releases.map((release) => (
        <li
          className="flex flex-wrap items-center gap-3 rounded-[22px] bg-card p-3 text-sm lg:px-4"
          key={release.id}
        >
          <RecordTile
            className={release.releaseType === "gray" ? undefined : "bg-background"}
            tone={release.releaseType === "gray" ? "gray" : "default"}
          >
            {release.buildNumber || "无"}
          </RecordTile>
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate font-medium text-sm">
              <Link
                className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                to={`/release-records/${encodeURIComponent(release.id)}`}
              >
                {release.commit.title || `构建 ${release.buildNumber}`}
              </Link>
            </h2>
            <p className="m-0 flex flex-wrap items-center gap-x-2 text-muted-foreground">
              <EnvironmentName
                environmentId={release.environment}
                fallback={release.environmentName}
              />
              <span>
                {release.operator}，{relativeTime(release.createdAtRaw)}
              </span>
            </p>
          </div>
          <ReleaseStatusBadge className="bg-background" release={release} />
          <Button asChild className="max-lg:hidden" variant="outline">
            <Link to={`/release-records/${encodeURIComponent(release.id)}`}>查看</Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}
