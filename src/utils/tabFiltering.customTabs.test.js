import { getTabsForSidebar } from "./tabFiltering";

const customTab = (overrides = {}) => ({
  _id: "id-1",
  key: "custom-id-1",
  label: { en: "Vocabulary", ar: "مفردات" },
  icon: "Bookmark",
  contentType: "objects",
  position: "left",
  order: 1,
  modes: ["studio", "reader"],
  enabled: true,
  ...overrides,
});

test("without custom tabs the result is unchanged", () => {
  expect(getTabsForSidebar("left", "studio", [])).toEqual(
    getTabsForSidebar("left", "studio")
  );
});

test("custom tabs come after the built-in tabs of their own sidebar", () => {
  const builtIn = getTabsForSidebar("left", "studio");
  const tabs = getTabsForSidebar("left", "studio", [
    customTab({ _id: "b", key: "custom-b", order: 2 }),
    customTab({ _id: "a", key: "custom-a", order: 1 }),
    customTab({ _id: "r", key: "custom-r", position: "right" }),
  ]);

  expect(tabs.slice(0, builtIn.length)).toEqual(builtIn);
  expect(tabs.slice(builtIn.length).map((t) => t.id)).toEqual([
    "custom-a",
    "custom-b",
  ]);
  expect(tabs[tabs.length - 1]).toMatchObject({
    isCustom: true,
    label: { en: "Vocabulary", ar: "مفردات" },
    customTab: expect.objectContaining({ _id: "b" }),
  });
});

test("custom tabs respect modes and enabled", () => {
  const tabs = [
    customTab({ key: "custom-studio-only", modes: ["studio"] }),
    customTab({ key: "custom-disabled", enabled: false }),
    customTab({ key: "custom-both" }),
  ];

  const ids = (mode) =>
    getTabsForSidebar("left", mode, tabs)
      .filter((t) => t.isCustom)
      .map((t) => t.id);

  expect(ids("studio")).toEqual(["custom-studio-only", "custom-both"]);
  expect(ids("reader")).toEqual(["custom-both"]);
});
