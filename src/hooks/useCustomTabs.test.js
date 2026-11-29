import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import useCustomTabs from "./useCustomTabs";
import { resetCustomTabsMock } from "../services/mocks/customTabs.mock";

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// The mock path never touches the network; CRA's Jest also can't parse axios' ESM build
jest.mock("../axios", () => ({ __esModule: true, default: {} }));

const BOOK = "book-1";

const renderUseCustomTabs = (bookId = BOOK) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCustomTabs(bookId), { wrapper });
};

const tabBody = (en, position = "left") => ({
  label: { en },
  contentType: "objects",
  position,
});

beforeEach(() => {
  resetCustomTabsMock();
});

test("returns a stable empty list without a bookId", () => {
  const { result, rerender } = renderUseCustomTabs(undefined);
  const first = result.current.customTabs;

  rerender();

  expect(first).toEqual([]);
  expect(result.current.customTabs).toBe(first);
});

test("creates tabs and splits them by sidebar", async () => {
  const { result } = renderUseCustomTabs();
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    await result.current.createTab(tabBody("Left tab"));
    await result.current.createTab(tabBody("Right tab", "right"));
  });

  await waitFor(() => expect(result.current.customTabs).toHaveLength(2));
  expect(result.current.leftCustomTabs.map((t) => t.label.en)).toEqual([
    "Left tab",
  ]);
  expect(result.current.rightCustomTabs.map((t) => t.label.en)).toEqual([
    "Right tab",
  ]);
});

test("createTab resolves to null when the request fails", async () => {
  const { result } = renderUseCustomTabs();

  let created;
  await act(async () => {
    created = await result.current.createTab(tabBody(""));
  });

  expect(created).toBeNull();
});

test("moveTab reorders within a sidebar", async () => {
  const { result } = renderUseCustomTabs();

  await act(async () => {
    await result.current.createTab(tabBody("A"));
    await result.current.createTab(tabBody("B"));
  });
  await waitFor(() => expect(result.current.leftCustomTabs).toHaveLength(2));

  const a = result.current.leftCustomTabs[0];
  await act(async () => {
    await result.current.moveTab(a._id, "down");
  });

  await waitFor(() =>
    expect(result.current.leftCustomTabs.map((t) => t.label.en)).toEqual([
      "B",
      "A",
    ])
  );

  // Already last: nothing happens
  let moved;
  await act(async () => {
    moved = await result.current.moveTab(a._id, "down");
  });
  expect(moved).toBeNull();
});

test("updateTab and deleteTab refresh the list", async () => {
  const { result } = renderUseCustomTabs();

  await act(async () => {
    await result.current.createTab(tabBody("Old name"));
  });
  await waitFor(() => expect(result.current.customTabs).toHaveLength(1));
  const tab = result.current.customTabs[0];

  await act(async () => {
    await result.current.updateTab(tab._id, { label: { en: "New name" } });
  });
  await waitFor(() =>
    expect(result.current.customTabs[0].label.en).toBe("New name")
  );

  let deleted;
  await act(async () => {
    deleted = await result.current.deleteTab(tab._id);
  });
  expect(deleted).toBe(true);
  await waitFor(() => expect(result.current.customTabs).toEqual([]));
});
