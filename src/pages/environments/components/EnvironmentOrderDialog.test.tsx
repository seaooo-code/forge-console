// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";

import {
  environmentsSnapshotQueryKey,
  fetchEnvironmentsSnapshot,
} from "../api/environments-snapshot";
import { EnvironmentOrderDialog } from "./EnvironmentOrderDialog";

const environment = (id: string, name: string) => ({
  description: "",
  icon: "test",
  id,
  name,
  tone: "blue",
  updatedAt: "",
});
const all = [environment("qa", "测试"), environment("pre", "预发"), environment("prod", "生产")];

const respond = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });

function Harness({ onSaved }: { onSaved: () => void }) {
  const { data } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  return data ? (
    <EnvironmentOrderDialog environments={data.environments} onClose={vi.fn()} onSaved={onSaved} />
  ) : null;
}

function renderDialog() {
  const onSaved = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Harness onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return onSaved;
}

const names = () =>
  screen
    .getAllByRole("listitem")
    .map((item) => item.textContent?.match(/测试|预发|生产|开发/)?.[0]);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("上移后按新顺序保存，到头时不再移动", async () => {
  const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) =>
    respond(200, { environments: init?.method === "PUT" ? [all[2], all[0], all[1]] : all }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  const onSaved = renderDialog();

  const up = await screen.findByRole("button", { name: "上移 生产" });
  expect(screen.getByRole("button", { name: "保存" })).toBeDisabled();
  await user.click(up);
  await user.click(up);
  await user.click(up);
  expect(names()).toEqual(["生产", "测试", "预发"]);
  expect(up).toHaveFocus();

  await user.click(screen.getByRole("button", { name: "保存" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(String(put?.[0])).toContain("/api/v1/environments/order");
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({ codes: ["prod", "qa", "pre"] });
});

test("调整期间有人新建了环境：提示并保留已调的顺序，新环境排在最后", async () => {
  let current = all;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method !== "PUT") return respond(200, { environments: current });
      current = [...all, environment("dev", "开发")];
      return respond(409, { error: "environment order outdated" });
    }),
  );
  const user = userEvent.setup();
  const onSaved = renderDialog();

  await user.click(await screen.findByRole("button", { name: "下移 测试" }));
  await user.click(screen.getByRole("button", { name: "保存" }));

  expect(await screen.findByText(/环境刚有增减/)).toBeInTheDocument();
  await waitFor(() => expect(names()).toEqual(["预发", "测试", "生产", "开发"]));
  expect(onSaved).not.toHaveBeenCalled();
});
