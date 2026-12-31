import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { ApplicationSwitcher } from "@/components/common/ApplicationSwitcher";
import { listHref } from "@/hooks/use-list-params";
import { phoneLayoutQuery, useMediaQuery } from "@/hooks/use-media-query";

import { Canvas } from "./Canvas";
import { PageCrumb } from "./PageCrumb";

type PageFrameProps = {
  /** 右上角的操作；手机上排在内容最前面，平分一行。 */
  actions?: ReactNode;
  children: ReactNode;
  /** 标题下的一排筛选（FilterPills）。手机上在渐变底上，可以左右滑动。 */
  filters?: ReactNode;
  /** 上级页面：电脑上显示在位置说明里，手机上是返回按钮。 */
  parent?: { href: string; label: string };
  /** 内容按当前应用筛选时为 true，页面上可以切换应用。 */
  scoped?: boolean;
  /** 标题下的一行说明。 */
  summary?: ReactNode;
  title: string;
  /** 下拉筛选和搜索框，电脑上和 filters 同一行靠右。 */
  toolbar?: ReactNode;
};

/** 所有页面共用的框架：电脑上标题在白色主区里；手机上标题和筛选在渐变底上，下面是白色内容区。 */
export function PageFrame({
  actions,
  children,
  filters,
  parent,
  scoped,
  summary,
  title,
  toolbar,
}: PageFrameProps) {
  const isPhone = useMediaQuery(phoneLayoutQuery);

  if (isPhone) {
    return (
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-5 pt-3 pb-3">
          <div className="flex min-h-11 items-center gap-1">
            {parent ? (
              <Link
                aria-label={`返回${parent.label}`}
                className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                to={listHref(parent.href)}
              >
                <ArrowLeft className="size-5" />
              </Link>
            ) : null}
            <h1 className="m-0 min-w-0 flex-1 truncate font-semibold text-2xl tracking-tight">
              {title}
            </h1>
            {scoped && !parent ? <ApplicationSwitcher className="-mr-3" /> : null}
          </div>
          {summary ? <p className="m-0 text-muted-foreground text-sm">{summary}</p> : null}
        </header>
        {filters ? (
          <div className="flex gap-2 overflow-x-auto px-4 pt-0.5 pb-3 [scrollbar-width:none]">
            {filters}
          </div>
        ) : null}
        <Canvas className="px-3 pt-4">
          {actions ? (
            <div className="mb-3 flex flex-wrap gap-2 px-1 [&>*]:flex-1">{actions}</div>
          ) : null}
          {toolbar ? <div className="mb-3 flex flex-wrap gap-2 px-1">{toolbar}</div> : null}
          {children}
        </Canvas>
      </div>
    );
  }

  return (
    <Canvas>
      <PageCrumb parent={parent} scoped={scoped} title={title} />
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="m-0 break-words font-semibold text-2xl tracking-tight">{title}</h1>
          {summary ? <p className="m-0 mt-1 text-muted-foreground text-sm">{summary}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {filters || toolbar ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
          {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}
      {children}
    </Canvas>
  );
}
