import { normalizeSpecialTabs, getSpecialTabBlockLabel } from "./specialTabs";
import { getTabsForSidebar } from "./tabFiltering";
import { SPECIAL_TABS_STRINGS, translateSpecialTabs } from "./specialTabs.i18n";

test("normalizeSpecialTabs drops invalid entries, defaults fields, keeps order", () => {
  expect(
    normalizeSpecialTabs([
      { id: "b", name: " Nature of Science ", description: "", blocks: [] },
      { id: "x", name: "   " },
      { name: "No id" },
      null,
      { id: "a", name: "Guiding Question" },
    ])
  ).toEqual([
    { id: "b", name: "Nature of Science", description: "", blocks: [] },
    { id: "a", name: "Guiding Question", description: "", blocks: [] },
  ]);
});

test("normalizeSpecialTabs handles a missing or non-array value", () => {
  expect(normalizeSpecialTabs(undefined)).toEqual([]);
  expect(normalizeSpecialTabs({})).toEqual([]);
});

test("getSpecialTabBlockLabel tries the usual fields", () => {
  expect(getSpecialTabBlockLabel("obj-1")).toBe("obj-1");
  expect(getSpecialTabBlockLabel({ title: "T", name: "N" })).toBe("T");
  expect(getSpecialTabBlockLabel({ type: "MCQ", _id: "1" })).toBe("MCQ");
  expect(getSpecialTabBlockLabel({})).toBe("");
});

const ids = (tabs) => tabs.map((tab) => tab.id);

test("the special-tabs tab is hidden unless the chapter has special tabs", () => {
  ["studio", "reader"].forEach((mode) => {
    expect(ids(getTabsForSidebar("left", mode))).not.toContain("special-tabs");
    expect(
      ids(getTabsForSidebar("left", mode, [], { hasSpecialTabs: true }))
    ).toContain("special-tabs");
  });
  expect(
    ids(getTabsForSidebar("right", "studio", [], { hasSpecialTabs: true }))
  ).not.toContain("special-tabs");
});

test("special tabs strings have Arabic translations and fall back to English", () => {
  expect(Object.keys(SPECIAL_TABS_STRINGS.ar).sort()).toEqual(
    Object.keys(SPECIAL_TABS_STRINGS.en).sort()
  );
  expect(translateSpecialTabs("fr", "noBlocks")).toBe("Nothing here yet.");
});
