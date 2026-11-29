/**
 * @file customTabs.api.js
 * @description API for author-defined custom tabs (per book) and their
 * content (per chapter). The UI must only import from this file.
 *
 * The backend endpoints are not ready yet, so the localStorage mock is used
 * unless REACT_APP_CUSTOM_TABS_MOCK=false. Contract:
 * docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md (§4).
 *
 * Error handling follows services/api.js: failures show a toast, reads
 * return [] and writes return null.
 */

import { toast } from "react-toastify";
import { default as axios2 } from "../axios";
import { tCustomTabs } from "../utils/customTabs.i18n";
import {
  mockGetCustomTabs,
  mockCreateCustomTab,
  mockUpdateCustomTab,
  mockReorderCustomTabs,
  mockDeleteCustomTab,
  mockGetCustomTabItems,
  mockSaveCustomTabItems,
} from "./mocks/customTabs.mock";

// Shared with the UI (and enforced by the mock like the backend should)
export {
  MAX_CUSTOM_TABS_PER_SIDE,
  CUSTOM_TAB_CONTENT_TYPES,
  CUSTOM_TAB_POSITIONS,
} from "./mocks/customTabs.mock";

export const MAX_CUSTOM_TAB_LABEL_LENGTH = 40;

export const USE_CUSTOM_TABS_MOCK =
  process.env.REACT_APP_CUSTOM_TABS_MOCK !== "false";

const showError = (error) => {
  toast.error(error?.response?.data?.message || error?.message);
};

export const getCustomTabs = async (bookId) => {
  try {
    if (USE_CUSTOM_TABS_MOCK) return await mockGetCustomTabs(bookId);
    const res = await axios2.get(`/books/${bookId}/custom-tabs`);
    return res.data;
  } catch (error) {
    showError(error);
    return [];
  }
};

/**
 * @param {string} bookId
 * @param {{ label: {en: string, ar?: string}, icon?: string,
 *   contentType: "objects"|"mixed", position: "left"|"right",
 *   modes?: string[] }} body
 */
export const createCustomTab = async (bookId, body) => {
  try {
    const tab = USE_CUSTOM_TABS_MOCK
      ? await mockCreateCustomTab(bookId, body)
      : (await axios2.post(`/books/${bookId}/custom-tabs`, body)).data;
    toast.success(tCustomTabs("tabAdded"));
    return tab;
  } catch (error) {
    showError(error);
    return null;
  }
};

export const updateCustomTab = async (bookId, tabId, patch) => {
  try {
    const tab = USE_CUSTOM_TABS_MOCK
      ? await mockUpdateCustomTab(bookId, tabId, patch)
      : (await axios2.patch(`/books/${bookId}/custom-tabs/${tabId}`, patch))
          .data;
    toast.success(tCustomTabs("tabUpdated"));
    return tab;
  } catch (error) {
    showError(error);
    return null;
  }
};

/**
 * @param {string} bookId
 * @param {{ position: "left"|"right", ids: string[] }} body - every custom
 *   tab id in that sidebar, in the new order
 */
export const reorderCustomTabs = async (bookId, body) => {
  try {
    if (USE_CUSTOM_TABS_MOCK) return await mockReorderCustomTabs(bookId, body);
    const res = await axios2.put(`/books/${bookId}/custom-tabs/order`, body);
    return res.data;
  } catch (error) {
    showError(error);
    return null;
  }
};

/** Deletes the tab and its content in every chapter. Returns true on success. */
export const deleteCustomTab = async (bookId, tabId) => {
  try {
    if (USE_CUSTOM_TABS_MOCK) {
      await mockDeleteCustomTab(bookId, tabId);
    } else {
      await axios2.delete(`/books/${bookId}/custom-tabs/${tabId}`);
    }
    toast.success(tCustomTabs("tabDeleted"));
    return true;
  } catch (error) {
    showError(error);
    return false;
  }
};

export const getCustomTabItems = async (chapterId, tabId) => {
  try {
    if (USE_CUSTOM_TABS_MOCK) {
      return await mockGetCustomTabItems(chapterId, tabId);
    }
    const res = await axios2.get(`/chapters/${chapterId}/custom-tabs/${tabId}`);
    return res.data;
  } catch (error) {
    showError(error);
    return [];
  }
};

/**
 * Request body for the real endpoint, matching the built-in tabs:
 * - "objects" sends { ids } like updateTabObjects
 * - "mixed" sends { enrichingContents } like submitEnrichingContents
 */
export const toCustomTabItemsBody = (contentType, items) =>
  contentType === "mixed"
    ? {
        enrichingContents: items.map((item) => ({
          contentType: item.type === "link" ? "url" : item.type,
          contentValue: item.contentValue,
        })),
      }
    : { ids: items.map((item) => item._id) };

/**
 * @param {string} chapterId
 * @param {{ _id: string, contentType: "objects"|"mixed" }} tab
 * @param {Object[]} items - the list items as shown in the tab
 */
export const saveCustomTabItems = async (chapterId, tab, items) => {
  try {
    // The real backend gets the same body as the built-in tabs. The mock
    // stores what that backend would return: enriching-content items for
    // "mixed", and full items for "objects" (it has no object store to
    // resolve ids against).
    const data = USE_CUSTOM_TABS_MOCK
      ? await mockSaveCustomTabItems(
          chapterId,
          tab._id,
          tab.contentType === "mixed"
            ? toCustomTabItemsBody("mixed", items).enrichingContents
            : items
        )
      : (
          await axios2.post(
            `/chapters/${chapterId}/custom-tabs/${tab._id}`,
            toCustomTabItemsBody(tab.contentType, items)
          )
        ).data;
    // The mock's message stands in for the server's; show ours, translated
    toast.success(
      USE_CUSTOM_TABS_MOCK ? tCustomTabs("tabContentSaved") : data?.message
    );
    return data;
  } catch (error) {
    showError(error);
    return null;
  }
};
