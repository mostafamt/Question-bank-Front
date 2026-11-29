import { CUSTOM_TABS_STRINGS, translateCustomTabs } from "./customTabs.i18n";

test("every English string has an Arabic translation", () => {
  const en = Object.keys(CUSTOM_TABS_STRINGS.en).sort();
  const ar = Object.keys(CUSTOM_TABS_STRINGS.ar).sort();
  expect(ar).toEqual(en);
});

test("fills placeholders and falls back to English", () => {
  expect(translateCustomTabs("ar", "sideFull", { max: 5 })).toBe(
    "تحتوي هذه اللوحة بالفعل على 5 تبويبات مخصصة"
  );
  expect(translateCustomTabs("fr", "addTab")).toBe("Add tab");
  expect(translateCustomTabs("en", "deleteTitle", { name: "Notes" })).toBe(
    "Delete “Notes”?"
  );
});
