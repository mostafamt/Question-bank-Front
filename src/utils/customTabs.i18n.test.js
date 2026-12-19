import { CUSTOM_TABS_STRINGS, translateCustomTabs } from "./customTabs.i18n";

test("every English string has an Arabic translation", () => {
  const en = Object.keys(CUSTOM_TABS_STRINGS.en).sort();
  const ar = Object.keys(CUSTOM_TABS_STRINGS.ar).sort();
  expect(ar).toEqual(en);
});

test("fills placeholders and falls back to English", () => {
  expect(translateCustomTabs("ar", "errLabelMax", { max: 40 })).toBe(
    "يجب ألا يزيد الاسم عن 40 حرفًا"
  );
  expect(translateCustomTabs("fr", "editTitle")).toBe("Edit Tab");
  expect(translateCustomTabs("en", "deleteTitle", { name: "Notes" })).toBe(
    "Delete “Notes”?"
  );
});
