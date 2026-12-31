import type { LucideIcon } from "lucide-react";

export type NavItem = {
  /** 右侧角标和它的读法，例如构建失败数；count 为 0 时不显示。 */
  badge?: { count: number; label: string };
  href: string;
  icon: LucideIcon;
  id: string;
  label: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/** 当前路径在导航里的位置：高亮哪一项、页面叫什么、上级是谁。 */
export type NavLocation = {
  navId: string;
  parent?: { href: string; label: string };
  /** 页面内容按当前应用筛选。 */
  scoped: boolean;
  title: string;
};
