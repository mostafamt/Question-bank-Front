/**
 * @file specialTabs.i18n.js
 * @description English/Arabic UI strings for the Special Tabs panel.
 * Same approach as customTabs.i18n.js: strings are picked by the store's
 * `language`, falling back to English.
 */

import { useCallback } from "react";
import { useStore } from "../store/store";

export const SPECIAL_TABS_STRINGS = {
  en: {
    chooseTab: "Choose special tab",
    specialTabs: "Special Tabs",
    noBlocks: "Nothing here yet.",
  },
  ar: {
    chooseTab: "اختر تبويبًا خاصًا",
    specialTabs: "تبويبات خاصة",
    noBlocks: "لا يوجد محتوى بعد.",
  },
};

/**
 * @param {string} language - "en" | "ar" (anything else falls back to English)
 * @param {string} key - Key in SPECIAL_TABS_STRINGS
 * @returns {string}
 */
export const translateSpecialTabs = (language, key) =>
  SPECIAL_TABS_STRINGS[language]?.[key] ?? SPECIAL_TABS_STRINGS.en[key] ?? key;

/**
 * @returns {{ t: (key: string) => string, language: string, isRtl: boolean }}
 */
export const useSpecialTabsText = () => {
  const language = useStore((s) => s.language);
  const t = useCallback(
    (key) => translateSpecialTabs(language, key),
    [language]
  );
  return { t, language, isRtl: language === "ar" };
};
