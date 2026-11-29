/**
 * @file useCustomTabs.js
 * @description react-query hook for a book's author-defined custom tabs.
 * See docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md (Phase 1).
 */

import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getCustomTabs,
  createCustomTab,
  updateCustomTab,
  reorderCustomTabs,
  deleteCustomTab,
} from "../services/customTabs.api";

// Stable empty value so consumers' memos don't recompute while loading
const EMPTY_TABS = [];

export const customTabsQueryKey = (bookId) => ["custom-tabs", bookId];

// The API layer already shows a toast and returns null/false on failure;
// throwing lets react-query run onError (rollback) for those results.
const orThrow = (result) => {
  if (result === null || result === false) {
    throw new Error("Custom tabs request failed");
  }
  return result;
};

/**
 * @param {string} bookId
 * @returns {{
 *   customTabs: Object[], leftCustomTabs: Object[], rightCustomTabs: Object[],
 *   createTab: Function, updateTab: Function, deleteTab: Function,
 *   moveTab: Function, isLoading: boolean, isSaving: boolean
 * }}
 */
const useCustomTabs = (bookId) => {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => customTabsQueryKey(bookId), [bookId]);

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => getCustomTabs(bookId),
    enabled: Boolean(bookId),
    refetchOnWindowFocus: false,
  });

  const customTabs = data || EMPTY_TABS;

  const leftCustomTabs = useMemo(
    () => customTabs.filter((tab) => tab.position === "left"),
    [customTabs]
  );
  const rightCustomTabs = useMemo(
    () => customTabs.filter((tab) => tab.position === "right"),
    [customTabs]
  );

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    [queryClient, queryKey]
  );

  const createMutation = useMutation({
    mutationFn: async (body) => orThrow(await createCustomTab(bookId, body)),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ tabId, patch }) =>
      orThrow(await updateCustomTab(bookId, tabId, patch)),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (tabId) => orThrow(await deleteCustomTab(bookId, tabId)),
    onSuccess: invalidate,
  });

  const reorderMutation = useMutation({
    mutationFn: async (body) => orThrow(await reorderCustomTabs(bookId, body)),
    // Optimistic: apply the new order right away, roll back on failure
    onMutate: async ({ position, ids }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (tabs = []) =>
        tabs
          .map((tab) =>
            tab.position === position
              ? { ...tab, order: ids.indexOf(tab._id) + 1 }
              : tab
          )
          .sort((a, b) =>
            a.position === b.position
              ? a.order - b.order
              : a.position === "left"
              ? -1
              : 1
          )
      );
      return { previous };
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
    },
    onSettled: invalidate,
  });

  // The callbacks resolve to the result, or null on failure (already toasted)
  const { mutateAsync: create } = createMutation;
  const createTab = useCallback(
    (body) => create(body).catch(() => null),
    [create]
  );

  const { mutateAsync: update } = updateMutation;
  const updateTab = useCallback(
    (tabId, patch) => update({ tabId, patch }).catch(() => null),
    [update]
  );

  const { mutateAsync: remove } = deleteMutation;
  const deleteTab = useCallback(
    (tabId) => remove(tabId).then(() => true, () => false),
    [remove]
  );

  /**
   * Move a custom tab one step within its sidebar.
   * @param {string} tabId
   * @param {"up"|"down"} direction
   */
  const { mutateAsync: reorder } = reorderMutation;
  const moveTab = useCallback(
    (tabId, direction) => {
      const tab = customTabs.find((t) => t._id === tabId);
      if (!tab) return Promise.resolve(null);

      const ids = customTabs
        .filter((t) => t.position === tab.position)
        .map((t) => t._id);
      const from = ids.indexOf(tabId);
      const to = direction === "up" ? from - 1 : from + 1;
      if (to < 0 || to >= ids.length) return Promise.resolve(null);

      [ids[from], ids[to]] = [ids[to], ids[from]];
      return reorder({ position: tab.position, ids }).catch(() => null);
    },
    [customTabs, reorder]
  );

  return {
    customTabs,
    leftCustomTabs,
    rightCustomTabs,
    createTab,
    updateTab,
    deleteTab,
    moveTab,
    isLoading,
    isSaving:
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending ||
      reorderMutation.isPending,
  };
};

export default useCustomTabs;
