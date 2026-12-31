import { describe, expect, it } from "vitest";

import { defaultForm } from "../constants";
import { buildModuleInput, parseBranchRules, validateBranchRules, validateRepositoryPath } from ".";

const form = {
  ...defaultForm,
  applicationId: "app-demo",
  id: "module-profile",
  name: "用户资料",
  owner: { id: "user-1", name: "林溪" },
};

describe("buildModuleInput", () => {
  it("去掉描述两端的空格", () => {
    expect(buildModuleInput({ ...form, description: "  用户资料业务模块  " }, "").description).toBe(
      "用户资料业务模块",
    );
  });

  it("应用里已有通用模块时自动依赖它，没有时自己就是通用模块", () => {
    expect(buildModuleInput(form, "module-common")).toMatchObject({
      commonModuleId: "module-common",
      kind: "Feature",
    });
    const common = buildModuleInput(form, "");
    expect(common.kind).toBe("Common");
    expect(common.commonModuleId).toBeUndefined();
  });

  it("没有填自动构建分支时不提交自动构建环境", () => {
    expect(
      buildModuleInput({ ...form, autoBuildEnvironment: "test" }, "").buildConfig,
    ).toMatchObject({ autoBuildBranches: [], autoBuildEnvironment: "" });
    expect(
      buildModuleInput(
        { ...form, autoBuildBranches: "main，release/*", autoBuildEnvironment: "test" },
        "",
      ).buildConfig,
    ).toMatchObject({ autoBuildBranches: ["main", "release/*"], autoBuildEnvironment: "test" });
  });
});

describe("分支规则和路径", () => {
  it("逗号、空格和换行都能隔开分支，重复的只留一个", () => {
    expect(parseBranchRules("main, release/*\nmain 、hotfix")).toEqual([
      "main",
      "release/*",
      "hotfix",
    ]);
  });

  it("拦下写错的规则和仓库外的路径", () => {
    expect(validateBranchRules("release/[0-9]*")).toBe(true);
    expect(validateBranchRules("release/[0-9")).not.toBe(true);
    expect(validateRepositoryPath("deploy/Dockerfile")).toBe(true);
    expect(validateRepositoryPath("/Dockerfile")).not.toBe(true);
    expect(validateRepositoryPath("../Dockerfile")).not.toBe(true);
  });
});
