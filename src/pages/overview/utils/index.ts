import { formatDistanceToNowStrict } from "date-fns";
import { zhCN } from "date-fns/locale";

import type { CodeSourceConnection } from "@/pages/code-sources";
import type { RuntimeEnvironment } from "@/pages/environments";
import type { ReleasePointerRecord } from "@/pages/release-records";
import type { BuildRunRecord } from "@/types/builds";
import type { ModuleRecord } from "@/types/modules";
import { isMainlineBranch } from "@/utils";

import { credentialExpiringWithinMs } from "../constants";
import type {
  CellKey,
  CellState,
  ModuleRow,
  OverviewModel,
  ReleaseBlocker,
  RouteCell,
  RouteEntry,
  RuntimeGroup,
} from "../types";

export const cellId = ({ environment, moduleId, runtimeVersion }: CellKey) =>
  `${runtimeVersion}::${moduleId}::${environment}`;

/** 没有指定环境时默认看的那个：阶段是生产的环境，没有就取最后一个。环境顺序可以调整，不能只按位置取。 */
export const defaultEnvironment = (environments: RuntimeEnvironment[]) =>
  environments.find((environment) => environment.icon === "production") ?? environments.at(-1);

const laterTime = (a: string, b: string) => (Date.parse(b) > Date.parse(a) || !a ? b : a);

/**
 * 把出现过的运行时版本整理成网格分段：有生效路由的版本在前，按最近活动从新到旧；
 * 没有生效路由的版本（发布都已停用，或只有构建）排在后面，默认收进「历史版本」。
 * 构建成功前还没有版本号的构建不参与。
 */
export function collectRuntimeGroups(model: Pick<OverviewModel, "builds" | "releases">) {
  const groups = new Map<string, RuntimeGroup>();
  const touch = (runtimeVersion: string, at: string) => {
    if (!runtimeVersion) return undefined;
    const group = groups.get(runtimeVersion) ?? {
      activeRoutes: 0,
      isActive: false,
      lastActivityRaw: "",
      runtimeVersion,
    };
    group.lastActivityRaw = laterTime(group.lastActivityRaw, at);
    groups.set(runtimeVersion, group);
    return group;
  };
  for (const release of model.releases) {
    const group = touch(release.runtimeVersion, release.updatedAtRaw || release.createdAtRaw);
    if (group && release.status === "active" && release.channel === "") {
      group.activeRoutes += 1;
      group.isActive = true;
    }
  }
  for (const build of model.builds) {
    if (build.status === "success") touch(build.runtimeVersion, build.createdAtRaw);
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(b.isActive) - Number(a.isActive) ||
      (Date.parse(b.lastActivityRaw) || 0) - (Date.parse(a.lastActivityRaw) || 0) ||
      b.runtimeVersion.localeCompare(a.runtimeVersion, undefined, { numeric: true }),
  );
}

/**
 * 分成默认展示的分段和收起的历史版本。应用还没有任何生效发布时，最近活动的版本仍然默认展示；
 * 一个版本都没有时（还没有成功构建），给一段没有版本号的空网格，模块照常列出。
 */
export function splitRuntimeGroups(groups: RuntimeGroup[]) {
  const active = groups.filter((group) => group.isActive);
  const inactive = groups.filter((group) => !group.isActive);
  if (active.length) return { history: inactive, leading: active };
  if (inactive.length) return { history: inactive.slice(1), leading: inactive.slice(0, 1) };
  const empty: RuntimeGroup = {
    activeRoutes: 0,
    isActive: false,
    lastActivityRaw: "",
    runtimeVersion: "",
  };
  return { history: [], leading: [empty] };
}

/** 按「运行时版本 × 模块 × 环境」整理默认渠道的生效路由；渠道发布在发布记录页查看。 */
export function buildRouteCells(model: OverviewModel) {
  const buildsById = new Map(model.builds.map((build) => [build.id, build]));
  const cells = new Map<string, RouteCell>();

  for (const release of model.releases) {
    if (release.status !== "active" || !release.runtimeVersion || release.channel !== "") continue;
    const key = cellId({
      environment: release.environment,
      moduleId: release.moduleId,
      runtimeVersion: release.runtimeVersion,
    });
    const cell = cells.get(key) ?? {
      environment: release.environment,
      full: null,
      moduleId: release.moduleId,
      percentage: null,
    };
    const entry: RouteEntry = { build: buildsById.get(release.buildRecordId) ?? null, release };
    if (release.releaseType === "full") cell.full = entry;
    else if (release.grayStrategy === "percentage") cell.percentage = entry;
    cells.set(key, cell);
  }

  return cells;
}

/**
 * 格子里列出的构建：同一运行时版本的成功构建。还没产出版本号的排队、进行中和失败构建不知道属于哪个版本，
 * 只在 includePending 为 true 时列出（线上现状只放进最上面那一段，避免每段重复出现）。
 */
export function buildCellState(
  model: Pick<OverviewModel, "builds" | "modules">,
  cell: RouteCell | undefined,
  key: CellKey,
  includePending: boolean,
): CellState {
  const builds = model.builds
    .filter((build) => build.moduleId === key.moduleId && build.environment === key.environment)
    .sort((a, b) => b.number - a.number);
  const succeeded = builds.filter(
    (build) => build.status === "success" && build.runtimeVersion === key.runtimeVersion,
  );
  const full = cell?.full ?? null;
  const percentage = cell?.percentage ?? null;
  const fullNumber = full?.build?.number ?? full?.release.buildNumber ?? 0;
  const latest = builds.find((build) => build.status !== "canceled");

  return {
    candidates: succeeded.filter(
      (build) => build.number > fullNumber && build.id !== percentage?.release.buildRecordId,
    ),
    failed: includePending && latest?.status === "failed" ? latest : null,
    full,
    older: succeeded.filter(
      (build) => build.number < fullNumber && build.id !== percentage?.release.buildRecordId,
    ),
    percentage,
    running: includePending
      ? builds.filter((build) => build.status === "queued" || build.status === "running")
      : [],
  };
}

/** 格子上「发布」按钮直接对应的构建：主线分支上最新的那个，功能分支的构建要点开格子再选。 */
export const quickReleaseBuild = (state: CellState) =>
  state.candidates.find((build) => isMainlineBranch(build.branch, build.defaultBranch));

/** Common 模块在前，依赖它的模块紧跟其后；没有绑定 Common 的模块排在最后。 */
export function orderModules(modules: ModuleRecord[]): ModuleRow[] {
  const commons = modules.filter((module) => module.kind === "Common");
  const commonIds = new Set(commons.map((module) => module.id));
  const rows: ModuleRow[] = [];
  for (const common of commons) {
    const dependents = modules.filter((module) => module.commonModuleId === common.id);
    rows.push({ dependents, isLastDependent: false, module: common, parent: null });
    dependents.forEach((module, index) => {
      rows.push({
        dependents: [],
        isLastDependent: index === dependents.length - 1,
        module,
        parent: common,
      });
    });
  }
  for (const module of modules) {
    if (module.kind !== "Common" && !commonIds.has(module.commonModuleId ?? "")) {
      rows.push({ dependents: [], isLastDependent: false, module, parent: null });
    }
  }
  return rows;
}

const satisfies = (provides: Record<string, number>, requires: Record<string, number>) =>
  Object.entries(requires).every(([name, level]) => (provides[name] ?? 0) >= level);

/**
 * 发布到默认渠道前先检查能力约束，规则和后端一致（forge-server/docs/release-operations.md 1.3）：
 * 业务包的要求要被 Common 每一条生效中的发布满足；Common 要满足所有依赖它的模块线上的版本。
 * 只看默认渠道，其他渠道由后端在提交时检查。
 */
export function findReleaseBlocker(
  build: BuildRunRecord,
  model: OverviewModel,
): ReleaseBlocker | null {
  const module = model.modules.find((item) => item.id === build.moduleId);
  if (!module) return null;
  const buildsById = new Map(model.builds.map((item) => [item.id, item]));
  const activeReleases = (moduleId: string) =>
    model.releases.filter(
      (release) =>
        release.moduleId === moduleId &&
        release.environment === build.environment &&
        release.runtimeVersion === build.runtimeVersion &&
        release.channel === "" &&
        release.status === "active",
    );

  if (module.kind === "Common") {
    for (const feature of model.modules) {
      if (feature.commonModuleId !== module.id) continue;
      const release = activeReleases(feature.id).find(
        (item) => !satisfies(build.provides, buildsById.get(item.buildRecordId)?.requires ?? {}),
      );
      if (release) return { feature, kind: "feature-needs-newer", release };
    }
    return null;
  }

  const common = model.modules.find((item) => item.id === module.commonModuleId);
  if (!common || Object.keys(build.requires).length === 0) return null;
  const releases = activeReleases(common.id);
  if (releases.length === 0) return { common, kind: "common-missing" };
  const release = releases.find((item) => {
    const commonBuild = buildsById.get(item.buildRecordId);
    // 构建记录不在列表里时不知道它的能力，交给后端判断。
    return commonBuild ? !satisfies(commonBuild.provides, build.requires) : false;
  });
  if (!release) return null;
  const fix = model.builds
    .filter(
      (item) =>
        item.moduleId === common.id &&
        item.environment === build.environment &&
        item.runtimeVersion === build.runtimeVersion &&
        item.status === "success" &&
        satisfies(item.provides, build.requires),
    )
    .sort((a, b) => b.number - a.number)[0];
  return { common, fix: fix ?? null, kind: "common-outdated", release };
}

/** 全量构建打包时用的 Common 构建号；没有依赖或没有记录时返回 0。 */
export const bundledCommonNumber = (entry: RouteEntry | null, commonId: string) =>
  entry?.build?.dependencyBuilds.find((item) => item.moduleId === commonId)?.buildNumber ?? 0;

/** 构建怎么称呼：优先用提交说明，旧构建没有记录时退回构建号。 */
export const buildName = (build: BuildRunRecord) => build.commit.title || `构建 ${build.number}`;

/** 发布怎么称呼：同上；构建已被删除时没有构建号。 */
export const releaseName = (release: ReleasePointerRecord) =>
  release.commit.title ||
  (release.buildNumber ? `构建 ${release.buildNumber}` : "没有记录提交说明");

export function expiresInLabel(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  if (date.getTime() <= Date.now()) return "已过期";
  return `${formatDistanceToNowStrict(date, { locale: zhCN })}后过期`;
}

/** 14 天内到期的代码源凭证，按到期时间从近到远。 */
export function expiringConnections(connections: CodeSourceConnection[], now = Date.now()) {
  return connections
    .filter((connection) => {
      if (connection.status !== "active" || !connection.credentialExpiresAt) return false;
      const expiresAt = Date.parse(connection.credentialExpiresAt);
      return !Number.isNaN(expiresAt) && expiresAt - now <= credentialExpiringWithinMs;
    })
    .sort(
      (a, b) => Date.parse(a.credentialExpiresAt ?? "") - Date.parse(b.credentialExpiresAt ?? ""),
    );
}
