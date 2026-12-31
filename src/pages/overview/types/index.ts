import type { UpdateMode } from "@/constants";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ReleasePointerRecord } from "@/pages/release-records";
import type { TestPlanDetail } from "@/pages/test-plans";
import type { BuildRunRecord } from "@/types/builds";
import type { ModuleRecord } from "@/types/modules";

/** 一条生效中的路由：发布记录加上它指向的构建（构建可能已不在列表里）。 */
export type RouteEntry = {
  build: BuildRunRecord | null;
  release: ReleasePointerRecord;
};

/** 模块在某个环境、某个运行时版本下的访问路由。匹配顺序：比例 → 全量。 */
export type RouteCell = {
  environment: string;
  full: RouteEntry | null;
  moduleId: string;
  percentage: RouteEntry | null;
};

/** 网格里的一个格子：运行时版本分段 × 模块 × 环境。 */
export type CellKey = {
  environment: string;
  moduleId: string;
  runtimeVersion: string;
};

/** 线上现状按运行时版本分段，每段是一组兼容的通用包和功能包。 */
export type RuntimeGroup = {
  /** 默认渠道下生效中的路由数（全量和比例灰度各算一条）。 */
  activeRoutes: number;
  /** 有生效路由的版本默认展示，其余收进「历史版本」。 */
  isActive: boolean;
  /** 最近一次发布或成功构建的时间，用于排序。 */
  lastActivityRaw: string;
  runtimeVersion: string;
};

export type OverviewModel = {
  builds: BuildRunRecord[];
  environments: RuntimeEnvironment[];
  modules: ModuleRecord[];
  releases: ReleasePointerRecord[];
};

export type ReleaseKind = "full" | "percentage";

export type ReleaseComposerForm = {
  grayPercentage: number;
  kind: ReleaseKind;
  /** 空字符串表示跟随环境默认的生效方式。 */
  updateMode: UpdateMode | "";
};

export type GrayPercentageForm = {
  grayPercentage: number;
};

/** 左侧模块列：Common 模块后面紧跟依赖它的模块。 */
export type ModuleRow = {
  /** 依赖它的模块，只有 Common 模块才有。 */
  dependents: ModuleRecord[];
  /** 是不是同一组里的最后一个，用来收住连线。 */
  isLastDependent: boolean;
  module: ModuleRecord;
  /** 它依赖的 Common 模块；没有或不在列表里时为 null。 */
  parent: ModuleRecord | null;
};

/** 一个格子要展示的全部内容，由构建和生效中的发布算出来。 */
export type CellState = {
  /** 比当前全量新、还没被任何路由使用的成功构建，从新到旧。 */
  candidates: BuildRunRecord[];
  /** 最近一次构建失败时是那次构建。 */
  failed: BuildRunRecord | null;
  full: RouteEntry | null;
  /** 比当前全量旧的成功构建，可以回退过去，从新到旧。 */
  older: BuildRunRecord[];
  percentage: RouteEntry | null;
  /** 排队中或构建中的构建，从新到旧。 */
  running: BuildRunRecord[];
};

/** 发布这个构建会被后端拒绝的原因：Common 和业务包的能力对不上。 */
export type ReleaseBlocker =
  | { common: ModuleRecord; kind: "common-missing" }
  | {
      common: ModuleRecord;
      /** 能满足要求的 Common 构建；没有时要先构建新的 Common。 */
      fix: BuildRunRecord | null;
      kind: "common-outdated";
      release: ReleasePointerRecord;
    }
  | { feature: ModuleRecord; kind: "feature-needs-newer"; release: ReleasePointerRecord };

export type CellTab = "current" | "dependency" | "history" | "test-plans";

/** 打开中的格子弹窗。releaseBuildId 不为空时显示发布这个构建的表单。 */
export type CellDialogState = {
  key: CellKey;
  releaseBuildId: string;
  tab: CellTab;
};

/** 格子卡片、摘要和弹窗共用的取数和跳转。 */
export type CellActions = {
  open: (key: CellKey, tab: CellTab) => void;
  openBuild: (buildId: string) => void;
  openRelease: (key: CellKey, buildId: string) => void;
  stateOf: (key: CellKey) => CellState;
  /** 这个模块在这个环境里进行中的提测单。 */
  testPlansOf: (key: CellKey) => TestPlanDetail[];
};
