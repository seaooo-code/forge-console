// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";

import { EnvironmentCreatePage } from "./EnvironmentCreatePage";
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
  fetchEnvironmentDetailSnapshotMock,
  fetchEnvironmentsSnapshotMock,
  fetchStorageConfigurationsSnapshotMock,
  updateEnvironmentMock,
} = vi.hoisted(() => ({
  fetchEnvironmentDetailSnapshotMock: vi.fn(),
  fetchEnvironmentsSnapshotMock: vi.fn(),
  fetchStorageConfigurationsSnapshotMock: vi.fn(),
  updateEnvironmentMock: vi.fn(),
}));

vi.mock("@/api/storage-configurations", () => ({
  fetchAllStorageConfigurationsSnapshot: fetchStorageConfigurationsSnapshotMock,
}));

vi.mock("./api/environments-snapshot", () => ({
  createEnvironment: vi.fn(),
  fetchEnvironmentDetailSnapshot: fetchEnvironmentDetailSnapshotMock,
  fetchEnvironmentsSnapshot: fetchEnvironmentsSnapshotMock,
  updateEnvironment: updateEnvironmentMock,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EnvironmentCreatePage", () => {
  test("用户可以通过可视图标和色块修改环境视觉标识", async () => {
    fetchEnvironmentDetailSnapshotMock.mockResolvedValue({
      details: {
        qa: {
          allowTestPlans: false,
          defaultUpdateMode: "next_launch",
          description: "验收环境",
          icon: "test",
          id: "qa",
          name: "QA 环境",
          protected: true,
          status: "healthy",
          storageConfigurationId: "storage-qa",
          storageConfigurationName: "QA OSS",
          tone: "blue",
          updatedAt: "2026-12-31T08:00:00Z",
        },
      },
      environments: [],
    });
    fetchStorageConfigurationsSnapshotMock.mockResolvedValue({
      configurations: [{ id: "storage-qa", name: "QA OSS", bucket: "forge-qa" }],
    });
    updateEnvironmentMock.mockResolvedValue({ id: "qa" });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={queryClient}>
        <EnvironmentCreatePage environmentId="qa" mode="edit" onBack={vi.fn()} />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByPlaceholderText("例如：qa")).toHaveValue("qa"));
    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(await screen.findByRole("option", { name: "QA OSS · forge-qa" }));
    await user.click(await screen.findByRole("button", { name: "验收" }));
    const amberButton = screen.getByRole("button", { name: "琥珀" });
    expect(screen.getByLabelText("琥珀色块")).toBeInTheDocument();
    await user.click(amberButton);
    await user.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() =>
      expect(updateEnvironmentMock).toHaveBeenCalledWith(
        "qa",
        expect.objectContaining({ icon: "acceptance", tone: "amber" }),
      ),
    );
  });
});

describe("EnvironmentsPage", () => {
  test("环境卡片展示保存后的图标和颜色", async () => {
    fetchEnvironmentsSnapshotMock.mockResolvedValue({
      details: {},
      environments: [
        {
          allowTestPlans: false,
          defaultUpdateMode: "next_launch",
          description: "生产环境",
          icon: "production",
          id: "prod",
          name: "生产环境",
          protected: true,
          status: "healthy",
          storageConfigurationId: "storage-prod",
          storageConfigurationName: "生产 OSS",
          tone: "amber",
          updatedAt: "2026-12-31T08:00:00Z",
        },
      ],
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <EnvironmentsPage
          onCloseDrawer={vi.fn()}
          onCreateEnvironment={vi.fn()}
          onEditEnvironment={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("img", { name: "生产图标，颜色琥珀" })).toBeInTheDocument();
  });
});
