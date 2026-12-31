import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { ListHeader } from "@/components/layout";
import { usePermission } from "@/hooks/use-permission";

import { settingsEntries } from "./constants";

type SettingsPageProps = {
  /** 等我审批的权限申请数，显示在「权限申请」上。 */
  pendingRequestCount: number;
};

export function SettingsPage({ pendingRequestCount }: SettingsPageProps) {
  const { canAnywhere } = usePermission();
  const entries = settingsEntries.filter(
    (entry) => !entry.permission || canAnywhere(entry.permission),
  );

  return (
    <div className="flex flex-col gap-5">
      <ListHeader
        title="设置"
        summary={<p className="m-0 text-muted-foreground text-sm">平台级配置，平时很少改</p>}
      />
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
        {entries.map(({ description, href, icon: Icon, id, label }) => (
          <li key={id}>
            <Link
              to={href}
              className="flex min-h-18 items-center gap-3 rounded-2xl bg-card px-4 py-3 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-sm">{label}</span>
                <span className="block text-muted-foreground text-xs">{description}</span>
              </span>
              {id === "access-requests" && pendingRequestCount > 0 ? (
                <span className="rounded-full bg-primary px-2 font-medium text-primary-foreground text-xs">
                  {pendingRequestCount} 个待审批
                </span>
              ) : null}
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
