/**
 * @file customTabs.i18n.js
 * @description English/Arabic UI strings for the custom tabs feature
 * ("+" button, add/edit dialog, "⋮" menu, scroll arrows, toasts).
 * The app has no i18n library; like tab labels ({ en, ar } + getTabLabel),
 * strings are picked by the store's `language`, falling back to English.
 */

import { useCallback } from "react";
import { useStore } from "../store/store";

export const CUSTOM_TABS_STRINGS = {
  en: {
    addTab: "Add tab",
    sideFull: "This panel already has {max} custom tabs",
    scrollUp: "Scroll tabs up",
    scrollDown: "Scroll tabs down",

    // Dialog
    addTitle: "Add Tab",
    editTitle: "Edit Tab",
    close: "Close",
    labelEn: "Label (English)",
    labelAr: "Label (Arabic)",
    labelArHelp: "Optional. The English label is used when empty.",
    icon: "Icon",
    content: "Content",
    contentObjects: "Objects (like Recalls)",
    contentMixed: "Mixed: text, links, files, objects (like Enriching Content)",
    contentLocked: "The content type cannot be changed after the tab is created.",
    panel: "Panel",
    leftPanel: "Left panel",
    rightPanel: "Right panel",
    full: "(full)",
    visibleInReader: "Visible in Reader",
    cancel: "Cancel",
    add: "Add",
    save: "Save",
    errLabelRequired: "English label is required",
    errLabelMax: "Label must be {max} characters or less",
    errLabelDuplicate: "A tab with this name already exists in this book",

    // Icons
    iconBookmark: "Bookmark",
    iconStar: "Star",
    iconLightbulb: "Idea",
    iconSchool: "School",
    iconQuiz: "Quiz",
    iconScience: "Science",
    iconCalculate: "Math",
    iconTranslate: "Language",
    iconPublic: "World",
    iconPalette: "Art",
    iconMusicNote: "Music",
    iconExtension: "Activity",

    // "⋮" menu
    tabOptions: "Tab options",
    edit: "Rename / change icon",
    moveUp: "Move up",
    moveDown: "Move down",
    hideInReader: "Hide in Reader",
    showInReader: "Show in Reader",
    deleteTab: "Delete tab",
    deleteTitle: "Delete “{name}”?",
    deleteBody:
      "The tab and its content in every chapter of this book will be removed. This can't be undone.",
    delete: "Delete",

    // Tab content
    emptyAuthor: "No items yet. Click + to add some.",
    emptyReader: "Nothing here yet.",

    // Toasts
    tabAdded: "Tab added",
    tabUpdated: "Tab updated",
    tabDeleted: "Tab deleted",
    tabContentSaved: "Tab content saved",
  },
  ar: {
    addTab: "إضافة تبويب",
    sideFull: "تحتوي هذه اللوحة بالفعل على {max} تبويبات مخصصة",
    scrollUp: "تمرير التبويبات لأعلى",
    scrollDown: "تمرير التبويبات لأسفل",

    addTitle: "إضافة تبويب",
    editTitle: "تعديل التبويب",
    close: "إغلاق",
    labelEn: "الاسم (بالإنجليزية)",
    labelAr: "الاسم (بالعربية)",
    labelArHelp: "اختياري. يُستخدم الاسم الإنجليزي إذا تُرك فارغًا.",
    icon: "الأيقونة",
    content: "المحتوى",
    contentObjects: "عناصر تفاعلية (مثل تذكر)",
    contentMixed: "متنوع: نصوص، روابط، ملفات، عناصر (مثل إثرائيات)",
    contentLocked: "لا يمكن تغيير نوع المحتوى بعد إنشاء التبويب.",
    panel: "اللوحة",
    leftPanel: "اللوحة اليسرى",
    rightPanel: "اللوحة اليمنى",
    full: "(ممتلئة)",
    visibleInReader: "ظاهر في وضع القراءة",
    cancel: "إلغاء",
    add: "إضافة",
    save: "حفظ",
    errLabelRequired: "الاسم بالإنجليزية مطلوب",
    errLabelMax: "يجب ألا يزيد الاسم عن {max} حرفًا",
    errLabelDuplicate: "يوجد تبويب بهذا الاسم في هذا الكتاب بالفعل",

    iconBookmark: "إشارة مرجعية",
    iconStar: "نجمة",
    iconLightbulb: "فكرة",
    iconSchool: "مدرسة",
    iconQuiz: "اختبار",
    iconScience: "علوم",
    iconCalculate: "رياضيات",
    iconTranslate: "لغة",
    iconPublic: "العالم",
    iconPalette: "فن",
    iconMusicNote: "موسيقى",
    iconExtension: "نشاط",

    tabOptions: "خيارات التبويب",
    edit: "إعادة التسمية / تغيير الأيقونة",
    moveUp: "نقل لأعلى",
    moveDown: "نقل لأسفل",
    hideInReader: "إخفاء في وضع القراءة",
    showInReader: "إظهار في وضع القراءة",
    deleteTab: "حذف التبويب",
    deleteTitle: "حذف «{name}»؟",
    deleteBody:
      "سيُحذف التبويب ومحتواه في جميع فصول هذا الكتاب. لا يمكن التراجع عن ذلك.",
    delete: "حذف",

    emptyAuthor: "لا توجد عناصر بعد. اضغط + لإضافة عناصر.",
    emptyReader: "لا يوجد محتوى بعد.",

    tabAdded: "تمت إضافة التبويب",
    tabUpdated: "تم تحديث التبويب",
    tabDeleted: "تم حذف التبويب",
    tabContentSaved: "تم حفظ محتوى التبويب",
  },
};

/**
 * Translate a custom tabs string.
 * @param {string} language - "en" | "ar" (anything else falls back to English)
 * @param {string} key - Key in CUSTOM_TABS_STRINGS
 * @param {Object} [params] - Values for {placeholders}
 * @returns {string}
 */
export const translateCustomTabs = (language, key, params = {}) => {
  const text =
    CUSTOM_TABS_STRINGS[language]?.[key] ?? CUSTOM_TABS_STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] !== undefined ? String(params[name]) : match
  );
};

/** For non-React code (e.g. API toasts): uses the current store language */
export const tCustomTabs = (key, params) =>
  translateCustomTabs(useStore.getState().language, key, params);

/**
 * @returns {{ t: (key: string, params?: Object) => string, language: string,
 *   isRtl: boolean }}
 */
export const useCustomTabsText = () => {
  const language = useStore((s) => s.language);
  const t = useCallback(
    (key, params) => translateCustomTabs(language, key, params),
    [language]
  );
  return { t, language, isRtl: language === "ar" };
};
