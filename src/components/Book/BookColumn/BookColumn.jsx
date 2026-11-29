import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import BookColumnHeader from "../BookColumnHeader/BookColumnHeader";
import CustomTabMenu from "../CustomTabMenu/CustomTabMenu";
import PanelSheet from "../../Studio/components/PanelSheet";
import useMinimizeOnNavigate from "../../Studio/hooks/useMinimizeOnNavigate";
import useBreakpoint from "../../../hooks/useBreakpoint";
import useScrollEdges from "../../../hooks/useScrollEdges";
import { getColumnIcon } from "../../../utils/book-icons";
import { getTabLabel } from "../../../utils/tabFiltering";
import { useStore } from "../../../store/store";
import { MAX_CUSTOM_TABS_PER_SIDE } from "../../../services/customTabs.api";
import { useCustomTabsText } from "../../../utils/customTabs.i18n";

import styles from "./bookColumn.module.scss";

const BookColumn = (props) => {
  const {
    COLUMNS,
    onImageLoad,
    activeTab,
    setActiveTab,
    // Studio only: below desktop render an icon rail + slide-over drawer
    responsive = false,
    side = "left",
    navigationKey,
    // Authors only: (position, onCreated) => void, shows the "+" add tab button
    onAddTab,
    // Authors only: edit/move/hide/delete for custom tabs (CustomTabMenu)
    customTabActions,
  } = props;
  const language = useStore((s) => s.language);
  const { isDesktop } = useBreakpoint();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  useMinimizeOnNavigate(navigationKey, () => setDrawerOpen(false));

  // Collapsed tab list: arrows + fades when there are more tabs out of view
  const {
    ref: tabsScrollerRef,
    canScrollUp,
    canScrollDown,
    scrollByPage,
  } = useScrollEdges();

  const { t, isRtl } = useCustomTabsText();
  // Tooltips point toward the editor. MUI doesn't flip `placement` in RTL,
  // where the "left" column is drawn on the right.
  const tooltipPlacement = (side === "left") !== isRtl ? "right" : "left";

  const isSideFull =
    COLUMNS.filter((column) => column.isCustom).length >=
    MAX_CUSTOM_TABS_PER_SIDE;
  const addTabTitle = isSideFull
    ? t("sideFull", { max: MAX_CUSTOM_TABS_PER_SIDE })
    : t("addTab");

  const onChangeActiveTab = (tab) => {
    setActiveTab(tab);
    setTimeout(() => {
      onImageLoad();
    }, 50);
  };

  if (responsive && !isDesktop) {
    const activeColumn = COLUMNS.find((column) => column.id === activeTab?.id);

    const onClickRailTab = (column) => {
      if (column.id === activeTab?.id) {
        setDrawerOpen((open) => !open);
      } else {
        onChangeActiveTab(column);
        setDrawerOpen(true);
      }
    };

    return (
      <div className={styles["book-column-rail"]}>
        {COLUMNS.map((column) => {
          const IconComponent = getColumnIcon(column.id, column.meta?.icon);
          const label = getTabLabel(column.label, language);
          const isActive = column.id === activeTab?.id;
          return (
            <Tooltip
              key={column.id}
              title={label}
              placement={tooltipPlacement}
            >
              <IconButton
                aria-label={label}
                aria-pressed={isActive}
                color={isActive ? "primary" : "default"}
                className={isActive ? styles.active : undefined}
                onClick={() => onClickRailTab(column)}
              >
                <IconComponent />
              </IconButton>
            </Tooltip>
          );
        })}
        {onAddTab && (
          <Tooltip
            title={addTabTitle}
            placement={tooltipPlacement}
          >
            {/* span: a disabled button fires no events for the Tooltip */}
            <span>
              <IconButton
                aria-label={t("addTab")}
                color="primary"
                disabled={isSideFull}
                className={styles["add-tab-rail"]}
                // The new tab opens once it exists; show it in the drawer
                onClick={() => onAddTab(side, () => setDrawerOpen(true))}
              >
                <AddIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}
        <PanelSheet
          anchor={side}
          open={drawerOpen && Boolean(activeColumn)}
          title={activeColumn ? getTabLabel(activeColumn.label, language) : ""}
          onMinimize={() => setDrawerOpen(false)}
          onClose={() => {
            setDrawerOpen(false);
            onChangeActiveTab("");
          }}
          actions={
            <CustomTabMenu
              column={activeColumn}
              columns={COLUMNS}
              actions={customTabActions}
              onBeforeDelete={() => {
                setDrawerOpen(false);
                onChangeActiveTab("");
              }}
            />
          }
        >
          {activeColumn?.component}
        </PanelSheet>
      </div>
    );
  }

  let content = <></>;
  if (activeTab) {
    COLUMNS.forEach((column) => {
      if (column.id === activeTab.id) {
        content = (
          <div style={{ minHeight: "100%" }}>
            <BookColumnHeader
              columnName={getTabLabel(column.label, language)}
              close={() => onChangeActiveTab("")}
              actions={
                <CustomTabMenu
                  column={column}
                  columns={COLUMNS}
                  actions={customTabActions}
                  onBeforeDelete={() => onChangeActiveTab("")}
                />
              }
            />
            {column.component}
          </div>
        );
      }
    });
  } else {
    content = (
      <>
        <div ref={tabsScrollerRef} className={styles["tabs-scroller"]}>
          <div className={styles["tabs"]}>
            {COLUMNS.map((column) => {
              const IconComponent = getColumnIcon(column.id, column.meta?.icon);
              return (
                <button
                  key={column.id}
                  onClick={() => onChangeActiveTab(column)}
                >
                  <span>{getTabLabel(column.label, language)}</span>
                  <IconComponent />
                </button>
              );
            })}
            {onAddTab && (
              <Tooltip
                title={addTabTitle}
                placement={tooltipPlacement}
              >
                <span>
                  <button
                    type="button"
                    className={styles["add-tab"]}
                    aria-label={t("addTab")}
                    disabled={isSideFull}
                    // Opening the column resizes the editor, so re-measure the
                    // page areas after the new tab has opened
                    onClick={() =>
                      onAddTab(side, () => setTimeout(() => onImageLoad(), 100))
                    }
                  >
                    <span>{t("addTab")}</span>
                    <AddIcon />
                  </button>
                </span>
              </Tooltip>
            )}
          </div>
        </div>
        {/* Overlaid on a fade so they take no space; shown only when needed */}
        {canScrollUp && (
          <div className={`${styles["scroll-hint"]} ${styles.top}`}>
            <IconButton
              size="small"
              aria-label={t("scrollUp")}
              onClick={() => scrollByPage(-1)}
            >
              <KeyboardArrowUpIcon fontSize="small" />
            </IconButton>
          </div>
        )}
        {canScrollDown && (
          <div className={`${styles["scroll-hint"]} ${styles.bottom}`}>
            <IconButton
              size="small"
              aria-label={t("scrollDown")}
              onClick={() => scrollByPage(1)}
            >
              <KeyboardArrowDownIcon fontSize="small" />
            </IconButton>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      className={`${styles["book-column"]} ${
        activeTab ? "" : styles.collapsed
      }`}
      style={
        activeTab
          ? { flex: `0 0 ${20}%` }
          : // Collapsed: the inner .tabs-scroller scrolls; the column stays
            // fixed so the scroll arrows can sit over its edges
            { flex: `0 0 2.6%`, overflow: "hidden" }
      }
    >
      {content}
    </div>
  );
};

export default BookColumn;
