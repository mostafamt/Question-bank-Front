// custom.columns.js
import List from "../../Tabs/List/List";
import {
  getCustomTabItems,
  saveCustomTabItems,
} from "../../../services/customTabs.api";

/**
 * Build the column for an author-defined custom tab.
 * Custom tabs reuse List: "objects" behaves like Recalls and "mixed" like
 * Enriching Content, with the custom tab endpoints instead of the built-in ones.
 *
 * @param {Object} config - Tab config from getTabsForSidebar (isCustom: true)
 * @param {Object} params
 * @param {string} params.chapterId - Current chapter ID
 * @param {boolean} [params.reader] - Reader mode (read-only list)
 * @param {Function} [params.changePageById] - Navigate to page by ID
 * @param {Function} [params.navigateToBlock] - Navigate to block
 * @returns {Object} Column configuration
 */
export const buildCustomTabColumn = (
  config,
  { chapterId, reader, changePageById, navigateToBlock }
) => {
  const tab = config.customTab;

  return {
    id: config.id,
    label: config.label,
    isCustom: true,
    meta: tab,
    component: (
      <List
        // Remount when switching between custom tabs so state never leaks
        key={tab.key}
        chapterId={chapterId}
        tab={{ name: tab.key, label: tab.label.en }}
        contentType={tab.contentType}
        fetchItems={() => getCustomTabItems(chapterId, tab._id)}
        saveItems={(items) => saveCustomTabItems(chapterId, tab, items)}
        reader={reader}
        changePageById={changePageById}
        navigateToBlock={navigateToBlock}
      />
    ),
  };
};
