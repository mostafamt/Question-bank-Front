/**
 * End-to-end check of adding items to a custom tab: "+" → pick items →
 * Submit → stored per chapter → shown again after a fresh load.
 * Runs against the localStorage mock behind services/customTabs.api.
 */
import React from "react";
import "@testing-library/jest-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { buildCustomTabColumn } from "./custom.columns";
import { toCustomTabConfig } from "../../../utils/tabFiltering";
import {
  createCustomTab,
  getCustomTabItems,
} from "../../../services/customTabs.api";
import { resetCustomTabsMock } from "../../../services/mocks/customTabs.mock";
import { useStore } from "../../../store/store";

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// The mock path never touches the network; CRA's Jest also can't parse axios' ESM build
jest.mock("../../../axios", () => ({ __esModule: true, default: {} }));

const BOOK = "book-1";
const CHAPTER = "chapter-1";

const renderTab = (tab, { chapterId = CHAPTER, reader = false } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const column = buildCustomTabColumn(toCustomTabConfig(tab), {
    chapterId,
    reader,
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {column.component}
    </QueryClientProvider>
  );
};

const listItems = () => within(screen.getByRole("list")).queryAllByRole("listitem");

let openModal;

beforeEach(() => {
  resetCustomTabsMock();
  openModal = jest.fn();
  useStore.setState({ openModal, language: "en" });
});

test("objects tab: pick items, submit, and they load again", async () => {
  const tab = await createCustomTab(BOOK, {
    label: { en: "Drills" },
    contentType: "objects",
    position: "left",
  });

  const { unmount } = renderTab(tab);
  expect(
    await screen.findByText("No items yet. Click + to add some.")
  ).toBeInTheDocument();

  // "+" opens the same object picker as the built-in tabs
  userEvent.click(screen.getByRole("button", { name: "Add item" }));
  expect(openModal).toHaveBeenCalledWith("tabs", expect.any(Object));
  const pickerProps = openModal.mock.calls[0][1];

  // What ObjectsTableModalContent hands back after "Select"
  act(() => {
    pickerProps.setCheckedObjects([
      { id: "obj-1", _id: "obj-1", name: "Fractions quiz", type: "MCQ" },
    ]);
  });
  expect(screen.getByText("Fractions quiz")).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Submit" }));
  await waitFor(async () =>
    expect(await getCustomTabItems(CHAPTER, tab._id)).toHaveLength(1)
  );

  // Fresh load (new query cache): the item comes back from storage
  unmount();
  renderTab(tab);
  expect(await screen.findByText("Fractions quiz")).toBeInTheDocument();

  // Content is per chapter
  unmount();
  renderTab(tab, { chapterId: "chapter-2" });
  expect(
    await screen.findByText("No items yet. Click + to add some.")
  ).toBeInTheDocument();
});

test("picked items survive Studio rebuilding the columns", async () => {
  const tab = await createCustomTab(BOOK, {
    label: { en: "Drills" },
    contentType: "objects",
    position: "right",
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Studio rebuilds every column (new elements, new `tab` objects) on
  // re-render, e.g. when the picker modal closes and the store changes
  const build = () => (
    <QueryClientProvider client={queryClient}>
      {
        buildCustomTabColumn(toCustomTabConfig(tab), { chapterId: CHAPTER })
          .component
      }
    </QueryClientProvider>
  );

  const { rerender } = render(build());
  await screen.findByText("No items yet. Click + to add some.");
  userEvent.click(screen.getByRole("button", { name: "Add item" }));
  act(() => {
    openModal.mock.calls[0][1].setCheckedObjects([
      { id: "obj-1", _id: "obj-1", name: "Fractions quiz", type: "MCQ" },
    ]);
  });

  rerender(build());
  rerender(build());

  expect(screen.getByText("Fractions quiz")).toBeInTheDocument();
});

test("mixed tab: add a link, submit, and it loads again", async () => {
  const tab = await createCustomTab(BOOK, {
    label: { en: "Extras" },
    contentType: "mixed",
    position: "right",
  });

  const { unmount } = renderTab(tab);
  await screen.findByText("No items yet. Click + to add some.");

  // "+" opens the Enriching Content dialog, not the object picker
  userEvent.click(screen.getByRole("button", { name: "Add item" }));
  expect(openModal).toHaveBeenCalledWith("enriching-content", expect.any(Object));
  const { onConfirm } = openModal.mock.calls[0][1];

  act(() => {
    onConfirm({ type: "link", contentValue: "https://example.com/video" });
  });
  expect(listItems()).toHaveLength(1);

  userEvent.click(screen.getByRole("button", { name: "Submit" }));
  await waitFor(async () =>
    expect(await getCustomTabItems(CHAPTER, tab._id)).toEqual([
      { contentType: "url", contentValue: "https://example.com/video" },
    ])
  );

  unmount();
  renderTab(tab);
  await waitFor(() => expect(listItems()).toHaveLength(1));
});

test("reader sees saved items read-only, with no + or Submit", async () => {
  const tab = await createCustomTab(BOOK, {
    label: { en: "Drills" },
    contentType: "objects",
    position: "left",
  });

  const { unmount } = renderTab(tab);
  await screen.findByText("No items yet. Click + to add some.");
  userEvent.click(screen.getByRole("button", { name: "Add item" }));
  act(() => {
    openModal.mock.calls[0][1].setCheckedObjects([
      { id: "obj-1", _id: "obj-1", name: "Fractions quiz", type: "MCQ" },
    ]);
  });
  userEvent.click(screen.getByRole("button", { name: "Submit" }));
  await waitFor(async () =>
    expect(await getCustomTabItems(CHAPTER, tab._id)).toHaveLength(1)
  );
  unmount();

  renderTab(tab, { reader: true });
  expect(await screen.findByText("Fractions quiz")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add item" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();
});
