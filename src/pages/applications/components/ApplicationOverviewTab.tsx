import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { CopyableCode } from "@/components/common/CopyableCode";
import { ModuleIcon } from "@/components/common/ModuleTree";
import { StatusChip } from "@/components/common/StatusChip";
import { KeyValues, SectionCard } from "@/components/layout";
import { EnvironmentName } from "@/pages/environments";
import { fetchAllModulesSnapshot, modulesAllQueryKey } from "@/pages/modules";
import { fetchAllReleaseRecordsSnapshot, releaseRecordsAllQueryKey } from "@/pages/release-records";
import { formatTime } from "@/utils";

import { applicationStatusChipKinds } from "../constants";
import type { ApplicationWithDetail } from "../types";

export function ApplicationOverviewTab({ application, detail }: ApplicationWithDetail) {
  const releaseFilters = { applicationId: detail.id, status: "active" } as const;
  const { data: releaseSnapshot } = useQuery({
    queryFn: () => fetchAllReleaseRecordsSnapshot(releaseFilters),
    queryKey: releaseRecordsAllQueryKey(releaseFilters),
  });
  const moduleFilters = { applicationId: detail.id };
  // 详情接口里的模块没有描述，描述从模块列表里取。
  const { data: moduleSnapshot } = useQuery({
    queryFn: () => fetchAllModulesSnapshot(moduleFilters),
    queryKey: modulesAllQueryKey(moduleFilters),
  });

  const describeEnvironment = (environmentId: string) => {
    if (!releaseSnapshot) return "";
    const releases = releaseSnapshot.records.filter((item) => item.environment === environmentId);
    const grayCount = releases.filter((item) => item.releaseType === "gray").length;
    if (grayCount) return `${grayCount} 个灰度中`;
    return releases.length ? "正常" : "还没有发布";
  };

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
      <div className="grid gap-3 lg:gap-4">
        <SectionCard title="基本信息">
          <KeyValues
            items={[
              {
                label: "状态",
                value: (
                  <StatusChip
                    className="bg-background"
                    kind={applicationStatusChipKinds[application.status]}
                  >
                    {application.status}
                  </StatusChip>
                ),
              },
              { label: "标识", value: <code className="font-mono">{application.slug}</code> },
              { label: "平台", value: application.platform },
              { label: "负责人", value: detail.owner },
              { label: "创建时间", value: formatTime(application.createdAt) },
            ]}
          />
        </SectionCard>
        <SectionCard description="App 拉取版本时要带上它。" title="接入凭证">
          <CopyableCode label="App Key" value={detail.appKey} />
        </SectionCard>
      </div>
      <div className="grid gap-3 lg:gap-4">
        <SectionCard title="启用的环境">
          <ul className="m-0 list-none p-0">
            {detail.environments.map((item) => (
              <li
                className="flex min-h-10 items-center justify-between gap-3 text-sm"
                key={item.environment}
              >
                <EnvironmentName environmentId={item.environment} fallback={item.environment} />
                <span className="text-muted-foreground">
                  {describeEnvironment(item.environment)}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="模块">
          {detail.modules.length ? (
            <ul className="m-0 list-none p-0">
              {detail.modules.map((module) => (
                <li key={module.id}>
                  <Link
                    className="-mx-1.5 flex min-h-13 items-center gap-3 rounded-lg px-1.5 py-1.5 text-sm outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                    to={`/modules/${encodeURIComponent(module.id)}`}
                  >
                    <ModuleIcon isCommon={module.kind === "Common"} />
                    <span className="min-w-0 flex-1 leading-snug">
                      <span className="block truncate font-medium">{module.name}</span>
                      <span className="block truncate text-muted-foreground text-xs">
                        {moduleSnapshot?.modules.find((item) => item.id === module.id)
                          ?.description || module.repository}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-muted-foreground text-sm">还没有登记模块。</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
