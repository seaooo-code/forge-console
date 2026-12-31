import { describe, expect, it } from "vitest";

import { defaultForm } from "../constants";
import { buildModuleInput } from ".";

describe("buildModuleInput", () => {
  it("trims the optional module description", () => {
    const input = buildModuleInput({
      ...defaultForm,
      applicationId: "app-demo",
      description: "  用户资料业务模块  ",
      id: "module-profile",
      kind: "Common",
      name: "用户资料",
      ownerUserId: "user-1",
      repository: {
        connectionId: "code-source-1",
        defaultBranch: "main",
        externalRepositoryId: "repository-1",
        fullName: "acme/profile",
        webUrl: "https://github.com/acme/profile",
      },
    });

    expect(input.description).toBe("用户资料业务模块");
  });
});
