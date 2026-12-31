// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";

import { useAuthStore } from "@/store/use-auth-store";

import type { AuthSession } from "@/types/auth";
import { EnvironmentsPage } from "./EnvironmentsPage";

class TestResizeObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}

vi.stubGlobal("ResizeObserver", TestResizeObserver);
HTMLElement.prototype.scrollIntoView = vi.fn();
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
HTMLElement.prototype.setPointerCapture = vi.fn();
HTMLElement.prototype.releasePointerCapture = vi.fn();

const {
  fetchEnvironmentsSnapshotMock,
  fetchStorageConfigurationsSnapshotMock,
  updateEnvironmentMock,
  createEnvironmentMock,
} = vi.hoisted(() => ({
  fetchEnvironmentsSnapshotMock: vi.fn(),
  fetchStorageConfigurationsSnapshotMock: vi.fn(),
  createEnvironmentMock: vi.fn(),
  updateEnvironmentMock: vi.fn(),
}));

vi.mock("@/api/storage-configurations", () => ({
  fetchAllStorageConfigurationsSnapshot: fetchStorageConfigurationsSnapshotMock,
}));

vi.mock("./api/environments-snapshot", () => ({
  createEnvironment: createEnvironmentMock,
  environmentStorageOptionsQueryKey: ["environments", "storage-options"],
  environmentsSnapshotQueryKey: ["environments"],
  fetchEnvironmentsSnapshot: fetchEnvironmentsSnapshotMock,
  updateEnvironment: updateEnvironmentMock,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const environment = {
  allowTestPlans: false,
  defaultUpdateMode: "next_launch",
  description: "验收环境",
  icon: "test",
  id: "qa",
  name: "QA",
  protected: true,
  status: "healthy",
  storageConfigurationId: "storage-qa",
  storageConfigurationName: "QA OSS",
  tone: "blue",
  updatedAt: "2026-12-31T08:00:00Z",
};

function renderPage(isCreating = false) {
  useAuthStore.setState({ session: { platformAdmin: true } as AuthSession });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <EnvironmentsPage isCreating={isCreating} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("EnvironmentsPage", () => {
  test("用户可以修改环境的图标和颜色", async () => {
    fetchEnvironmentsSnapshotMock.mockResolvedValue({ environments: [environment] });
    fetchStorageConfigurationsSnapshotMock.mockResolvedValue({
      configurations: [{ bucket: "forge-qa", id: "storage-qa", name: "QA OSS" }],
    });
    updateEnvironmentMock.mockResolvedValue(environment);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("img", { name: "测试图标，颜色蓝色" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "编辑 QA" }));
    expect(screen.getByLabelText("标识")).toHaveValue("qa");
    await user.click(screen.getByRole("button", { name: "验收" }));
    await user.click(screen.getByRole("button", { name: "琥珀" }));
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(updateEnvironmentMock).toHaveBeenCalledWith(
        "qa",
        expect.objectContaining({
          code: "qa",
          icon: "acceptance",
          storageConfigurationId: "storage-qa",
          tone: "amber",
        }),
      ),
    );
  });

  test("新建时标识不能和已有环境重复，并且必须选存储", async () => {
    fetchEnvironmentsSnapshotMock.mockResolvedValue({ environments: [environment] });
    fetchStorageConfigurationsSnapshotMock.mockResolvedValue({ configurations: [] });
    const user = userEvent.setup();
    renderPage(true);

    await user.type(await screen.findByLabelText("标识"), "qa");
    await user.type(screen.getByLabelText("名称"), "验收");
    await user.click(screen.getByRole("button", { name: "创建" }));

    expect(await screen.findByText("这个标识已经用过了")).toBeInTheDocument();
    expect(screen.getByText("请选择存储")).toBeInTheDocument();
    expect(createEnvironmentMock).not.toHaveBeenCalled();
  });
});
