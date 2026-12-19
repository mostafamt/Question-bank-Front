// reader.columns.js
import StudioThumbnails from "../StudioThumbnails/StudioThumbnails";
import List from "../../Tabs/List/List";
import TableOfContents from "../../Book/TableOfContents/TableOfContents";
import ExerciseTab from "../components/ExerciseTab/ExerciseTab";
import ChatTab from "../components/ChatTab/ChatTab";
import { LEFT_TAB_NAMES, RIGHT_TAB_NAMES } from "../constants";
import { getTabsForSidebar } from "../../../utils/tabFiltering";
import { buildCustomTabColumn } from "./custom.columns";
import SpecialTabsPanel from "../../SpecialTabs/SpecialTabsPanel";

/**
 * Build left columns for Book/Reader mode
 * @param {Object} params
 * @param {Array} params.pages - Array of page objects
 * @param {Object} params.activePage - Currently active page
 * @param {Function} params.setActivePage - Set active page
 * @param {Function} params.onChangeActivePage - Page change handler
 * @param {Function} params.changePageById - Navigate to page by ID
 * @param {Function} params.navigateToBlock - Navigate to block
 * @param {string} params.chapterId - Current chapter ID
 * @param {Object} params.thumbnailsRef - Ref for thumbnails component
 * @param {Array} [params.customTabs] - The book's custom tabs
 * @param {Array} [params.specialTabs] - The chapter's special tabs
 * @returns {Array} Array of column configurations
 */
export const buildReaderLeftColumns = ({
  pages,
  activePage,
  setActivePage,
  onChangeActivePage,
  changePageById,
  navigateToBlock,
  chapterId,
  thumbnailsRef,
  customTabs,
  specialTabs = [],
}) => {
  // Get filtered tabs for reader mode
  const tabConfigs = getTabsForSidebar("left", "reader", customTabs, {
    hasSpecialTabs: specialTabs.length > 0,
  });

  // Map tab configs to column objects
  return tabConfigs
    .map((config) => {
      if (config.isCustom) {
        return buildCustomTabColumn(config, {
          chapterId,
          reader: true,
          changePageById,
          navigateToBlock,
        });
      }

      switch (config.id) {
        case "thumbnails":
          // Find active page index for StudioThumbnails
          const activePageIndex = pages?.findIndex((p) => p._id === activePage?._id) ?? 0;

          return {
            id: config.id,
            label: config.label,
            component: (
              <StudioThumbnails
                pages={pages}
                activePage={activePageIndex}
                onClickImage={(index) => {
                  const page = pages[index];
                  if (page && setActivePage) setActivePage(page);
                  if (page && onChangeActivePage) onChangeActivePage(page);
                }}
                ref={thumbnailsRef}
              />
            ),
          };

        case "recalls":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={LEFT_TAB_NAMES.RECALLS}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "micro-learning":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={LEFT_TAB_NAMES.MICRO_LEARNING}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "enriching-content":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={LEFT_TAB_NAMES.ENRICHING_CONTENT}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "chat":
          return {
            id: config.id,
            label: config.label,
            component: <ChatTab chapterId={chapterId} />,
          };

        case "special-tabs":
          return {
            id: config.id,
            label: config.label,
            component: (
              <SpecialTabsPanel
                // New chapter: start again from its first special tab
                key={chapterId}
                specialTabs={specialTabs}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        default:
          console.warn(`Unknown reader left tab ID: ${config.id}`);
          return null;
      }
    })
    .filter(Boolean); // Remove nulls
};

/**
 * Build right columns for Book/Reader mode
 * @param {Object} params
 * @param {Array} params.pages - Array of page objects
 * @param {Function} params.setActivePage - Set active page
 * @param {Function} params.onChangeActivePage - Page change handler
 * @param {Function} params.changePageById - Navigate to page by ID
 * @param {Function} params.navigateToBlock - Navigate to block
 * @param {string} params.chapterId - Current chapter ID
 * @param {Array} [params.customTabs] - The book's custom tabs
 * @returns {Array} Array of column configurations
 */
export const buildReaderRightColumns = ({
  pages,
  setActivePage,
  onChangeActivePage,
  changePageById,
  navigateToBlock,
  chapterId,
  customTabs,
}) => {
  // Get filtered tabs for reader mode
  const tabConfigs = getTabsForSidebar("right", "reader", customTabs);

  // Map tab configs to column objects
  return tabConfigs
    .map((config) => {
      if (config.isCustom) {
        return buildCustomTabColumn(config, {
          chapterId,
          reader: true,
          changePageById,
          navigateToBlock,
        });
      }

      switch (config.id) {
        case "table-of-contents":
          return {
            id: config.id,
            label: config.label,
            component: (
              <TableOfContents
                pages={pages}
                setActivePage={setActivePage}
                chapterId={chapterId}
                onChangeActivePage={onChangeActivePage}
              />
            ),
          };

        case "glossary-keywords":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "illustrative-interactions":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={RIGHT_TAB_NAMES.ILLUSTRATIVE_INTERACTIONS}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "check-yourself-right":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={LEFT_TAB_NAMES.CHECK_YOURSELF}
                reader
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "exercise-right":
          return {
            id: config.id,
            label: config.label,
            component: <ExerciseTab chapterId={chapterId} />,
          };

        default:
          console.warn(`Unknown reader right tab ID: ${config.id}`);
          return null;
      }
    })
    .filter(Boolean); // Remove nulls
};
