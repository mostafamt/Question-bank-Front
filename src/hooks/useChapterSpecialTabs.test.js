import React from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import useChapterSpecialTabs from "./useChapterSpecialTabs";
import { getChapter } from "../api/bookapi";

jest.mock("../api/bookapi", () => ({ getChapter: jest.fn() }));

const SPECIAL_TABS = [
  { id: "1", name: "Guiding Question", description: "", blocks: [] },
  { id: "2", name: "Engaging Introduction", description: "", blocks: [] },
];

const renderUseSpecialTabs = (chapterId) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useChapterSpecialTabs(chapterId), { wrapper });
};

beforeEach(() => {
  getChapter.mockReset();
});

test("returns the chapter's special tabs", async () => {
  getChapter.mockResolvedValue({ _id: "c1", specialTabs: SPECIAL_TABS });
  const { result } = renderUseSpecialTabs("c1");

  await waitFor(() => expect(result.current.specialTabs).toHaveLength(2));
  expect(result.current.specialTabs.map((t) => t.name)).toEqual([
    "Guiding Question",
    "Engaging Introduction",
  ]);
  expect(getChapter).toHaveBeenCalledTimes(1);
  expect(getChapter).toHaveBeenCalledWith("c1");
});

test("returns a stable empty list without a chapterId", () => {
  const { result, rerender } = renderUseSpecialTabs(undefined);
  const first = result.current.specialTabs;

  rerender();

  expect(first).toEqual([]);
  expect(result.current.specialTabs).toBe(first);
  expect(getChapter).not.toHaveBeenCalled();
});

test("returns an empty list when the chapter has none or the request fails", async () => {
  getChapter.mockResolvedValueOnce({ _id: "c1", specialTabs: [] });
  const { result: empty } = renderUseSpecialTabs("c1");
  await waitFor(() => expect(empty.current.isLoading).toBe(false));
  expect(empty.current.specialTabs).toEqual([]);

  getChapter.mockRejectedValueOnce(new Error("Network Error"));
  const { result: failed } = renderUseSpecialTabs("c2");
  await waitFor(() => expect(failed.current.isLoading).toBe(false));
  expect(failed.current.specialTabs).toEqual([]);
});
