/**
 * @file useChapterSpecialTabs.js
 * @description Loads a chapter's special tabs (GET /chapters/:chapterId).
 * See docs/2026-12-19/SPECIAL_TABS_PLAN.md.
 */

import { useQuery } from "@tanstack/react-query";
import { getChapter } from "../api/bookapi";
import { normalizeSpecialTabs } from "../utils/specialTabs";

export const chapterQueryKey = (chapterId) => ["chapter", chapterId];

// Stable default so the column memos don't recompute on every render
const EMPTY_SPECIAL_TABS = [];

/**
 * @param {string} chapterId
 * @returns {{ specialTabs: Object[], isLoading: boolean }}
 *   specialTabs keeps its reference until the data changes; it is empty
 *   while loading, without a chapterId, or when the request fails
 */
const useChapterSpecialTabs = (chapterId) => {
  const { data, isLoading } = useQuery({
    queryKey: chapterQueryKey(chapterId),
    queryFn: () => getChapter(chapterId),
    enabled: Boolean(chapterId),
    select: (chapter) => normalizeSpecialTabs(chapter?.specialTabs),
    retry: false,
  });

  return {
    specialTabs: data?.length ? data : EMPTY_SPECIAL_TABS,
    isLoading: Boolean(chapterId) && isLoading,
  };
};

export default useChapterSpecialTabs;
