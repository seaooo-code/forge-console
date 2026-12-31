import type { LucideIcon } from "lucide-react";
import {
  Building2,
  Database,
  GitFork,
  KeyRound,
  Layers3,
  Puzzle,
  ScrollText,
  ShieldCheck,
  UserRoundPlus,
} from "lucide-react";

import type { Permission } from "@/types/auth";

export type SettingsEntry = {
  description: string;
  href: string;
  icon: LucideIcon;
  id: string;
  label: string;
  /** 只对在租户范围或任一应用具备该权限的用户显示。 */
  permission?: Permission;
};

/** 平台级配置，平时很少改，统一从「设置」进入。 */
export const settingsEntries: SettingsEntry[] = [
  {
    description: "连接 GitHub 和 GitLab，模块从这里选仓库",
    href: "/code-sources",
    icon: GitFork,
    id: "code-sources",
    label: "代码源",
  },
  {
    description: "构建用的 Dockerfile 模板和参数",
    href: "/build-adapters",
    icon: Puzzle,
    id: "build-adapters",
    label: "构建适配器",
  },
  {
    description: "构建产物上传到哪里",
    href: "/storage",
    icon: Database,
    id: "storage",
    label: "存储",
  },
  {
    description: "图标、颜色、发布保护和提测单开关",
    href: "/environments",
    icon: Layers3,
    id: "environments",
    label: "环境",
  },
  {
    description: "给客户端和脚本调用接口用",
    href: "/access-tokens",
    icon: KeyRound,
    id: "access-tokens",
    label: "访问令牌",
  },
  {
    description: "谁能构建、发布和管理",
    href: "/roles",
    icon: ShieldCheck,
    id: "roles",
    label: "角色与权限",
  },
  {
    description: "申请权限，审批别人的申请",
    href: "/access-requests",
    icon: UserRoundPlus,
    id: "access-requests",
    label: "权限申请",
  },
  {
    description: "登录方式和成员归属",
    href: "/tenants",
    icon: Building2,
    id: "tenants",
    label: "租户",
    permission: "tenant:manage",
  },
  {
    description: "谁在什么时候改了什么",
    href: "/audit-logs",
    icon: ScrollText,
    id: "audit-logs",
    label: "审计日志",
    permission: "audit:view",
  },
];
