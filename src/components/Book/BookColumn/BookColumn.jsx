import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import BookColumnHeader from "../BookColumnHeader/BookColumnHeader";
import PanelSheet from "../../Studio/components/PanelSheet";
import useMinimizeOnNavigate from "../../Studio/hooks/useMinimizeOnNavigate";
import useBreakpoint from "../../../hooks/useBreakpoint";
import { getColumnIcon } from "../../../utils/book-icons";
import { getTabLabel } from "../../../utils/tabFiltering";
import { useStore } from "../../../store/store";
import { MAX_CUSTOM_TABS_PER_SIDE } from "../../../services/customTabs.api";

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
  } = props;
  const language = useStore((s) => s.language);
  const { isDesktop } = useBreakpoint();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  useMinimizeOnNavigate(navigationKey, () => setDrawerOpen(false));

  const isSideFull =
    COLUMNS.filter((column) => column.isCustom).length >=
    MAX_CUSTOM_TABS_PER_SIDE;
  const addTabTitle = isSideFull
    ? `This panel already has ${MAX_CUSTOM_TABS_PER_SIDE} custom tabs`
    : "Add tab";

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
              placement={side === "left" ? "right" : "left"}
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
            placement={side === "left" ? "right" : "left"}
          >
            {/* span: a disabled button fires no events for the Tooltip */}
            <span>
              <IconButton
                aria-label="Add tab"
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
            />
            {column.component}
          </div>
        );
      }
    });
  } else {
    content = (
      <div className={styles["tabs"]}>
        {COLUMNS.map((column) => {
          const IconComponent = getColumnIcon(column.id, column.meta?.icon);
          return (
            <button key={column.id} onClick={() => onChangeActiveTab(column)}>
              <span>{getTabLabel(column.label, language)}</span>
              <IconComponent />
            </button>
          );
        })}
        {onAddTab && (
          <Tooltip title={addTabTitle} placement={side === "left" ? "right" : "left"}>
            <span>
              <button
                type="button"
                className={styles["add-tab"]}
                aria-label="Add tab"
                disabled={isSideFull}
                // Opening the column resizes the editor, so re-measure the
                // page areas after the new tab has opened
                onClick={() =>
                  onAddTab(side, () => setTimeout(() => onImageLoad(), 100))
                }
              >
                <span>Add tab</span>
                <AddIcon />
              </button>
            </span>
          </Tooltip>
        )}
      </div>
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
          : // Collapsed: the tab list scrolls vertically when it's taller
            // than the column
            { flex: `0 0 2.6%`, overflowX: "hidden", overflowY: "auto" }
      }
    >
      {content}
    </div>
  );
};

export default BookColumn;
