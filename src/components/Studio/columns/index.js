// studio.columns.js
import StudioThumbnails from "../StudioThumbnails/StudioThumbnails";
import List from "../../Tabs/List/List";
import TableOfContents from "../../Book/TableOfContents/TableOfContents";
import StudioCompositeBlocks from "../StudioCompositeBlocks/StudioCompositeBlocks";
import StudioActions from "../StudioActions/StudioActions";
import ExerciseTab from "../components/ExerciseTab/ExerciseTab";
import { LEFT_TAB_NAMES, RIGHT_TAB_NAMES } from "../constants";
import { getTabsForSidebar } from "../../../utils/tabFiltering";
import { buildCustomTabColumn } from "./custom.columns";
import SpecialTabsPanel from "../../SpecialTabs/SpecialTabsPanel";

export const buildLeftColumns = ({
  pages,
  setPages,
  addLocalPages,
  addEmptyPage,
  addImportedPages,
  insertPageLocally,
  reorderPages,
  chapterId,
  activePageIndex,
  changePageByIndex,
  thumbnailsRef,
  changePageById,
  getBlockFromBlockId,
  hightBlock,
  onPageDeleted,
  customTabs,
  specialTabs = [],
}) => {
  // Create navigation function that combines page change and highlighting
  const navigateToBlock = (pageId, blockId) => {
    if (changePageById) changePageById(pageId);
    if (getBlockFromBlockId) getBlockFromBlockId(blockId);
    if (hightBlock) hightBlock(blockId);
  };

  // Get filtered tabs for studio mode
  const tabConfigs = getTabsForSidebar("left", "studio", customTabs, {
    hasSpecialTabs: specialTabs.length > 0,
  });

  // Map tab configs to column objects
  return tabConfigs
    .map((config) => {
      if (config.isCustom) {
        return buildCustomTabColumn(config, {
          chapterId,
          changePageById,
          navigateToBlock,
        });
      }

      switch (config.id) {
        case "thumbnails":
          return {
            id: config.id,
            label: config.label,
            component: (
              <StudioThumbnails
                pages={pages}
                setPages={setPages}
                addLocalPages={addLocalPages}
                addEmptyPage={addEmptyPage}
                addImportedPages={addImportedPages}
                insertPageLocally={insertPageLocally}
                reorderPages={reorderPages}
                activePage={activePageIndex}
                onClickImage={changePageByIndex}
                ref={thumbnailsRef}
                onPageDeleted={onPageDeleted}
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
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "check-yourself-left":
          return {
            id: config.id,
            label: config.label,
            component: (
              <List
                chapterId={chapterId}
                tab={LEFT_TAB_NAMES.CHECK_YOURSELF}
                changePageById={changePageById}
                navigateToBlock={navigateToBlock}
              />
            ),
          };

        case "exercise-left":
          return {
            id: config.id,
            label: config.label,
            component: <ExerciseTab chapterId={chapterId} />,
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
          console.warn(`Unknown left tab ID: ${config.id}`);
          return null;
      }
    })
    .filter(Boolean); // Remove nulls
};

export const buildRightColumns = ({
  areasProperties,
  setAreasProperties,
  activePageIndex,
  onEditText,
  onClickDeleteArea,
  type,
  onClickSubmit,
  loadingSubmit,
  updateAreaProperty,
  updateAreaPropertyById,
  types,
  onChangeLabel,
  subObject,
  tOfActiveType,
  onSubmitAutoGenerate,
  loadingAutoGenerate,
  onSelectFromLibrary,
  onClickToggleVirutalBlocks,
  showVB,
  compositeBlocks,
  totalAreas,
  compositeBlocksTypes,
  onChangeCompositeBlocks,
  processCompositeBlock,
  onSubmitCompositeBlocks,
  loadingSubmitCompositeBlocks,
  DeleteCompositeBlocks,
  highlight,
  setHighlight,
  chapterId,
  pages,
  setActivePageIndex,
  changePageById,
  getBlockFromBlockId,
  hightBlock,
  changePageByIndex,
  onClickHand,
  showBlocksStyling,
  setShowBlocksStyling,
  isWhiteOutMode,
  onToggleWhiteOutMode,
  customTabs,
}) => {
  // Create navigation function that combines page change and highlighting
  const navigateToBlock = (pageId, blockId) => {
    if (changePageById) changePageById(pageId);
    if (getBlockFromBlockId) getBlockFromBlockId(blockId);
    if (hightBlock) hightBlock(blockId);
  };

  // Get filtered tabs for studio mode
  const tabConfigs = getTabsForSidebar('right', 'studio', customTabs);

  // Map tab configs to column objects
  return tabConfigs.map(config => {
    if (config.isCustom) {
      return buildCustomTabColumn(config, {
        chapterId,
        changePageById,
        navigateToBlock,
      });
    }

    switch (config.id) {
      case 'table-of-contents':
        return {
          id: config.id,
          label: config.label,
          component: (
            <TableOfContents
              pages={pages}
              chapterId={chapterId}
              onChangeActivePage={(newPage) => {
                const newIndex = pages.findIndex((p) => p._id === newPage._id);
                if (newIndex !== -1 && changePageByIndex) {
                  changePageByIndex(newIndex);
                }
              }}
            />
          ),
        };

      case 'glossary-keywords':
        return {
          id: config.id,
          label: config.label,
          component: (
            <List
              chapterId={chapterId}
              tab={RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS}
              changePageById={changePageById}
              getBlockFromBlockId={getBlockFromBlockId}
              hightBlock={hightBlock}
              navigateToBlock={navigateToBlock}
            />
          ),
        };

      case 'illustrative-interactions':
        return {
          id: config.id,
          label: config.label,
          component: (
            <List
              chapterId={chapterId}
              tab={RIGHT_TAB_NAMES.ILLUSTRATIVE_INTERACTIONS}
              changePageById={changePageById}
              navigateToBlock={navigateToBlock}
            />
          ),
        };

      case 'block-authoring':
        return {
          id: config.id,
          label: config.label,
          component: (
            <StudioActions
              areasProperties={areasProperties}
              setAreasProperties={setAreasProperties}
              activePage={activePageIndex}
              onEditText={onEditText}
              onClickDeleteArea={onClickDeleteArea}
              type={type}
              onClickSubmit={onClickSubmit}
              loadingSubmit={loadingSubmit}
              updateAreaProperty={updateAreaProperty}
              updateAreaPropertyById={updateAreaPropertyById}
              types={types}
              onChangeLabel={onChangeLabel}
              subObject={subObject}
              tOfActiveType={tOfActiveType}
              onSubmitAutoGenerate={onSubmitAutoGenerate}
              loadingAutoGenerate={loadingAutoGenerate}
              onSelectFromLibrary={onSelectFromLibrary}
              onClickToggleVirutalBlocks={onClickToggleVirutalBlocks}
              showVB={showVB}
              showBlocksStyling={showBlocksStyling}
              onToggleBlocksStyling={() =>
                setShowBlocksStyling(!showBlocksStyling)
              }
              isWhiteOutMode={isWhiteOutMode}
              onToggleWhiteOutMode={onToggleWhiteOutMode}
            />
          ),
        };

      case 'composite-blocks':
        return {
          id: config.id,
          label: config.label,
          component: (
            <StudioCompositeBlocks
              compositeBlocks={compositeBlocks}
              totalAreas={totalAreas}
              compositeBlocksTypes={compositeBlocksTypes}
              onChangeCompositeBlocks={onChangeCompositeBlocks}
              processCompositeBlock={processCompositeBlock}
              onSubmitCompositeBlocks={onSubmitCompositeBlocks}
              loadingSubmitCompositeBlocks={loadingSubmitCompositeBlocks}
              DeleteCompositeBlocks={DeleteCompositeBlocks}
              highlight={highlight}
              setHighlight={setHighlight}
              onClickHand={onClickHand}
            />
          ),
        };

      default:
        console.warn(`Unknown right tab ID: ${config.id}`);
        return null;
    }
  }).filter(Boolean); // Remove nulls
};

// Export Reader builders
export {
  buildReaderLeftColumns,
  buildReaderRightColumns,
} from "./reader.columns";
