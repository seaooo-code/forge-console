import { describe, expect, test } from "vitest";

import type { RuntimeEnvironment } from "@/pages/environments";
import type { ReleasePointerRecord } from "@/pages/release-records";
import type { BuildRunRecord } from "@/types/builds";
import type { ModuleRecord } from "@/types/modules";

import type { OverviewModel } from "../types";
import {
  buildCellState,
  buildRouteCells,
  cellId,
  defaultEnvironment,
  findReleaseBlocker,
  orderModules,
  quickReleaseBuild,
} from "./index";

// 只填被测函数会读到的字段。
const module = (id: string, kind: ModuleRecord["kind"], commonModuleId = "") =>
  ({ commonModuleId, id, kind, name: id }) as ModuleRecord;

const build = (moduleId: string, number: number, fields: Partial<BuildRunRecord> = {}) =>
  ({
    branch: "main",
    defaultBranch: "main",
    environment: "prod",
    id: `${moduleId}-${number}`,
    moduleId,
    number,
    provides: {},
    requires: {},
    runtimeVersion: "1.0",
    status: "success",
    ...fields,
  }) as BuildRunRecord;

const release = (target: BuildRunRecord, fields: Partial<ReleasePointerRecord> = {}) =>
  ({
    buildNumber: target.number,
    buildRecordId: target.id,
    channel: "",
    environment: target.environment,
    grayStrategy: "",
    id: `release-${target.id}`,
    moduleId: target.moduleId,
    releaseType: "full",
    runtimeVersion: target.runtimeVersion,
    status: "active",
    ...fields,
  }) as ReleasePointerRecord;

const modules = [
  module("home", "Feature", "common"),
  module("standalone", "Feature"),
  module("common", "Common"),
  module("cart", "Feature", "common"),
];
const model = (builds: BuildRunRecord[], releases: ReleasePointerRecord[]): OverviewModel => ({
  builds,
  environments: [],
  modules,
  releases,
});
const homeKey = { environment: "prod", moduleId: "home", runtimeVersion: "1.0" };

describe("orderModules", () => {
  test("Common 排在前面，依赖它的模块紧跟其后，没有依赖的排最后", () => {
    const rows = orderModules(modules);
    expect(rows.map((row) => row.module.id)).toEqual(["common", "home", "cart", "standalone"]);
    expect(rows[0].dependents.map((item) => item.id)).toEqual(["home", "cart"]);
    expect(rows.map((row) => row.isLastDependent)).toEqual([false, false, true, false]);
    expect(rows[3].parent).toBeNull();
  });
});

describe("buildCellState", () => {
  test("区分可发布、可回退、灰度中和其他运行时版本的构建", () => {
    const builds = [
      build("home", 1),
      build("home", 2),
      build("home", 3),
      build("home", 4, { branch: "feat/a" }),
      build("home", 5),
      build("home", 6, { runtimeVersion: "2.0" }),
    ];
    const data = model(builds, [
      release(builds[1]),
      release(builds[2], {
        grayPercentage: 20,
        grayStrategy: "percentage",
        releaseType: "gray",
      }),
    ]);
    const cell = buildRouteCells(data).get(cellId(homeKey));
    const state = buildCellState(data, cell, homeKey, true);
    expect(state.full?.build?.number).toBe(2);
    expect(state.percentage?.build?.number).toBe(3);
    expect(state.candidates.map((item) => item.number)).toEqual([5, 4]);
    expect(state.older.map((item) => item.number)).toEqual([1]);
  });

  test("最近一次构建失败才算失败，取消的构建不算结果", () => {
    const failed = build("home", 2, { runtimeVersion: "", status: "failed" });
    const canceled = build("home", 3, { runtimeVersion: "", status: "canceled" });
    const data = model([build("home", 1), failed, canceled], []);
    expect(buildCellState(data, undefined, homeKey, true).failed).toBe(failed);
    expect(buildCellState(data, undefined, homeKey, false).failed).toBeNull();

    const fixed = model([...data.builds, build("home", 4)], []);
    expect(buildCellState(fixed, undefined, homeKey, true).failed).toBeNull();
  });

  test("格子上的发布按钮只对应主线分支的构建", () => {
    const data = model([build("home", 1), build("home", 2, { branch: "feat/a" })], []);
    const state = buildCellState(data, undefined, homeKey, true);
    expect(quickReleaseBuild(state)?.number).toBe(1);
  });
});

describe("findReleaseBlocker", () => {
  const feature = build("home", 8, { requires: { api: 3 } });
  const oldCommon = build("common", 1, { provides: { api: 2 } });
  const newCommon = build("common", 2, { provides: { api: 3 } });

  test("Common 没有发布时不能发布有要求的业务包", () => {
    expect(findReleaseBlocker(feature, model([feature], []))?.kind).toBe("common-missing");
    expect(findReleaseBlocker(build("home", 9), model([], []))).toBeNull();
  });

  test("线上 Common 不够新时给出能满足要求的构建", () => {
    const data = model([feature, oldCommon, newCommon], [release(oldCommon)]);
    expect(findReleaseBlocker(feature, data)).toMatchObject({
      fix: { number: 2 },
      kind: "common-outdated",
    });
    // 新的 Common 只在灰度时，没命中灰度的用户仍然拿旧版，所以还不能发布。
    data.releases.push(release(newCommon, { grayStrategy: "percentage", releaseType: "gray" }));
    expect(findReleaseBlocker(feature, data)?.kind).toBe("common-outdated");
    expect(findReleaseBlocker(feature, model(data.builds, [release(newCommon)]))).toBeNull();
  });

  test("Common 不能换成线上业务包用不了的旧版本", () => {
    const data = model([feature, oldCommon, newCommon], [release(newCommon), release(feature)]);
    expect(findReleaseBlocker(oldCommon, data)).toMatchObject({
      feature: { id: "home" },
      kind: "feature-needs-newer",
    });
    expect(findReleaseBlocker(newCommon, data)).toBeNull();
  });
});

describe("defaultEnvironment", () => {
  const environment = (id: string, icon: RuntimeEnvironment["icon"]) =>
    ({ icon, id }) as RuntimeEnvironment;

  test("生产环境排到最前面时，默认看的仍是生产", () => {
    const environments = [environment("prod", "production"), environment("qa", "test")];
    expect(defaultEnvironment(environments)?.id).toBe("prod");
  });

  test("没有生产环境时取最后一个", () => {
    const environments = [environment("dev", "development"), environment("qa", "test")];
    expect(defaultEnvironment(environments)?.id).toBe("qa");
  });
});
