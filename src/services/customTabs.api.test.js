import {
  getCustomTabs,
  updateCustomTab,
  reorderCustomTabs,
  deleteCustomTab,
  getCustomTabItems,
  saveCustomTabItems,
  toCustomTabItemsBody,
  USE_CUSTOM_TABS_MOCK,
} from "./customTabs.api";
import {
  resetCustomTabsMock,
  seedCustomTabsMock,
} from "./mocks/customTabs.mock";
import { toast } from "react-toastify";

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// The mock path never touches the network; CRA's Jest also can't parse axios' ESM build
jest.mock("../axios", () => ({ __esModule: true, default: {} }));

const BOOK = "book-1";
const OTHER_BOOK = "book-2";

const newTab = (overrides = {}) => ({
  label: { en: "Vocabulary", ar: "مفردات" },
  icon: "Bookmark",
  contentType: "objects",
  position: "left",
  ...overrides,
});

const seedTab = (overrides, bookId = BOOK) =>
  seedCustomTabsMock(bookId, [newTab(overrides)])[0];

beforeEach(() => {
  resetCustomTabsMock();
  jest.clearAllMocks();
});

test("uses the mock when the flag is not set to false", () => {
  expect(USE_CUSTOM_TABS_MOCK).toBe(true);
});

test("stored tabs have server-managed fields", async () => {
  const tab = seedTab();

  expect(tab).toMatchObject({
    bookId: BOOK,
    label: { en: "Vocabulary", ar: "مفردات" },
    position: "left",
    order: 1,
    enabled: true,
    modes: ["studio", "reader"],
  });
  expect(tab.key).toBe(`custom-${tab._id}`);
  expect(await getCustomTabs(BOOK)).toEqual([tab]);
});

test("tabs are scoped per book and persist in localStorage", async () => {
  seedTab();

  expect(await getCustomTabs(OTHER_BOOK)).toEqual([]);
  expect(window.localStorage.getItem("custom-tabs-mock-v1")).toContain(
    "Vocabulary"
  );
});

test("lists left tabs before right tabs, each by order", async () => {
  seedTab({ label: { en: "R1" }, position: "right" });
  seedTab({ label: { en: "L1" } });
  seedTab({ label: { en: "L2" } });

  const tabs = await getCustomTabs(BOOK);
  expect(tabs.map((t) => t.label.en)).toEqual(["L1", "L2", "R1"]);
});

test("rejects renaming to a duplicate or empty label with a toast", async () => {
  seedTab();
  const other = seedTab({ label: { en: "Other" } });

  expect(
    await updateCustomTab(BOOK, other._id, { label: { en: "vocabulary" } })
  ).toBeNull();
  expect(
    await updateCustomTab(BOOK, other._id, { label: { en: "  " } })
  ).toBeNull();
  expect(toast.error).toHaveBeenCalledWith(
    'A tab named "vocabulary" already exists'
  );
  expect(toast.error).toHaveBeenCalledWith("English label is required");

  // Same label in another book is fine
  const elsewhere = seedTab({ label: { en: "Other" } }, OTHER_BOOK);
  expect(
    await updateCustomTab(OTHER_BOOK, elsewhere._id, {
      label: { en: "Vocabulary" },
    })
  ).not.toBeNull();
});

test("updates label partially and ignores server-managed fields", async () => {
  const tab = seedTab();

  const updated = await updateCustomTab(BOOK, tab._id, {
    label: { ar: "جديد" },
    enabled: false,
    position: "right",
    order: 99,
  });

  expect(updated.label).toEqual({ en: "Vocabulary", ar: "جديد" });
  expect(updated.enabled).toBe(false);
  expect(updated.position).toBe("left");
  expect(updated.order).toBe(1);
});

test("reorders tabs within a sidebar", async () => {
  const a = seedTab({ label: { en: "A" } });
  const b = seedTab({ label: { en: "B" } });

  await reorderCustomTabs(BOOK, { position: "left", ids: [b._id, a._id] });
  expect((await getCustomTabs(BOOK)).map((t) => t.label.en)).toEqual(["B", "A"]);

  // Must list every tab in that sidebar
  expect(await reorderCustomTabs(BOOK, { position: "left", ids: [a._id] })).toBeNull();
});

test("stores content per chapter", async () => {
  const tab = seedTab();
  const items = [{ _id: "obj-1", type: "MCQ" }];

  await saveCustomTabItems("chapter-a", tab, items);

  expect(await getCustomTabItems("chapter-a", tab._id)).toEqual(items);
  expect(await getCustomTabItems("chapter-b", tab._id)).toEqual([]);
});

test("mixed tabs return items in the enriching-contents shape", async () => {
  const tab = seedTab({ contentType: "mixed" });

  await saveCustomTabItems("chapter-a", tab, [
    { _id: "1", type: "link", contentValue: "https://x.y", name: "x.y" },
  ]);

  expect(await getCustomTabItems("chapter-a", tab._id)).toEqual([
    { contentType: "url", contentValue: "https://x.y" },
  ]);
});

test("delete removes the tab and its content in every chapter", async () => {
  const tab = seedTab();
  await saveCustomTabItems("chapter-a", tab, [{ _id: "obj-1" }]);

  expect(await deleteCustomTab(BOOK, tab._id)).toBe(true);
  expect(await getCustomTabs(BOOK)).toEqual([]);
  expect(window.localStorage.getItem("custom-tabs-mock-v1")).not.toContain(
    "obj-1"
  );
  expect(await deleteCustomTab(BOOK, tab._id)).toBe(false);
});

test("builds the real request body like the built-in tabs", () => {
  expect(toCustomTabItemsBody("objects", [{ _id: "1" }, { _id: "2" }])).toEqual({
    ids: ["1", "2"],
  });
  expect(
    toCustomTabItemsBody("mixed", [
      { type: "link", contentValue: "https://x.y" },
      { type: "text", contentValue: "<p>hi</p>" },
    ])
  ).toEqual({
    enrichingContents: [
      { contentType: "url", contentValue: "https://x.y" },
      { contentType: "text", contentValue: "<p>hi</p>" },
    ],
  });
});
