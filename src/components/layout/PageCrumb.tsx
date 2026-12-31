import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { ApplicationSwitcher } from "@/components/common/ApplicationSwitcher";
import { listHref } from "@/hooks/use-list-params";

type PageCrumbProps = {
  /** 上级页面，例如「设置」。 */
  parent?: { href: string; label: string };
  /** 页面内容按当前应用筛选时为 true，最前面显示应用切换。 */
  scoped?: boolean;
  title: string;
};

/** 主区最上面的一行位置说明。手机上由顶部栏代替，不重复显示。 */
export function PageCrumb({ parent, scoped, title }: PageCrumbProps) {
  return (
    <nav aria-label="位置" className="mb-3 flex h-8 items-center gap-1 text-sm max-lg:hidden">
      {scoped ? (
        <>
          <ApplicationSwitcher className="-ml-2.5 text-muted-foreground" />
          <ChevronRight className="size-3.5 text-faint" />
        </>
      ) : null}
      {parent ? (
        <>
          <Link className="text-muted-foreground hover:text-foreground" to={listHref(parent.href)}>
            {parent.label}
          </Link>
          <ChevronRight className="size-3.5 text-faint" />
        </>
      ) : null}
      <span className="truncate font-medium">{title}</span>
    </nav>
  );
}
