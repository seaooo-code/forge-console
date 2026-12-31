import {
  Activity,
  ClipboardList,
  Layers,
  Package,
  Rocket,
  Settings,
  Smartphone,
} from "lucide-react";

import { settingsEntries } from "@/pages/settings";

import type { NavGroup, NavLocation } from "./layouts/types";

export const navGroups: NavGroup[] = [
  {
    label: "发布",
    items: [
      { id: "overview", label: "线上现状", href: "/", icon: Activity },
      { id: "builds", label: "构建", href: "/builds", icon: Package },
      { id: "release-records", label: "发布记录", href: "/release-records", icon: Rocket },
      { id: "test-plans", label: "提测单", href: "/test-plans", icon: ClipboardList },
    ],
  },
  {
    label: "管理",
    items: [
      { id: "modules", label: "模块", href: "/modules", icon: Layers },
      { id: "apps", label: "应用", href: "/apps", icon: Smartphone },
      { id: "settings", label: "设置", href: "/settings", icon: Settings },
    ],
  },
];

const scopedNavIds = new Set(["overview", "builds", "release-records", "test-plans", "modules"]);

/** 手机底部栏直接放的入口，其余收进「更多」。 */
export const phoneNavItems = [
  { id: "overview", label: "现状" },
  { id: "builds", label: "构建" },
  { id: "release-records", label: "发布" },
  { id: "modules", label: "模块" },
];

const matches = (href: string, path: string) =>
  href === path || (href !== "/" && path.startsWith(`${href}/`));

/** 路径不在导航里时返回 null（页面不存在）。平台级配置页都归到「设置」下。 */
export function findNavLocation(path: string): NavLocation | null {
  const item = navGroups.flatMap((group) => group.items).find((nav) => matches(nav.href, path));
  if (item) {
    return { navId: item.id, scoped: scopedNavIds.has(item.id), title: item.label };
  }
  const entry = settingsEntries.find((setting) => matches(setting.href, path));
  if (entry) {
    return {
      navId: "settings",
      parent: { href: "/settings", label: "设置" },
      scoped: false,
      title: entry.label,
    };
  }
  return path === "/account" ? { navId: "account", scoped: false, title: "账号设置" } : null;
}
