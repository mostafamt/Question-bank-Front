/**
 * @file SpecialTabsPanel.jsx
 * @description One sidebar tab that holds all of a chapter's special tabs
 * (from GET /chapters/:chapterId). A drawer inside the panel lists them by
 * name; the selected one is shown below the header.
 * See docs/2026-12-19/SPECIAL_TABS_PLAN.md.
 *
 * The drawer is kept inside the panel (not at the page edge) because the
 * panel itself may already be a drawer or bottom sheet (PanelSheet).
 */

import React from "react";
import {
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import CheckIcon from "@mui/icons-material/Check";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { getSpecialTabBlockLabel } from "../../utils/specialTabs";
import { useSpecialTabsText } from "../../utils/specialTabs.i18n";

import styles from "./specialTabsPanel.module.scss";

const DRAWER_ID = "special-tabs-drawer";

/**
 * @param {Object} props
 * @param {Array<{ id: string, name: string, description: string,
 *   blocks: Array }>} props.specialTabs - From useChapterSpecialTabs
 * @param {Function} [props.navigateToBlock] - (pageId, blockId) => void
 */
const SpecialTabsPanel = ({ specialTabs, navigateToBlock }) => {
  const { t } = useSpecialTabsText();
  // The drawer mounts into the panel (state, so it re-renders once attached)
  const [rootEl, setRootEl] = React.useState(null);
  const [selectedId, setSelectedId] = React.useState(specialTabs[0]?.id);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  // Fall back to the first tab when the selected one is gone (e.g. refetch)
  const selected =
    specialTabs.find((tab) => tab.id === selectedId) || specialTabs[0];

  const onSelect = (tab) => {
    setSelectedId(tab.id);
    setDrawerOpen(false);
  };

  if (!selected) return null;

  return (
    <div ref={setRootEl} className={styles["special-tabs"]}>
      <div className={styles.header}>
        <IconButton
          size="small"
          aria-label={t("chooseTab")}
          aria-controls={DRAWER_ID}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <MenuIcon />
        </IconButton>
        {/* Mouse shortcut; keyboard and screen readers use the ☰ button */}
        <div className={styles.title} onClick={() => setDrawerOpen(true)}>
          <Typography variant="subtitle1" component="h3" noWrap>
            {selected.name}
          </Typography>
          <ArrowDropDownIcon aria-hidden="true" />
        </div>
      </div>

      <div className={styles.body}>
        {selected.description && (
          <Typography variant="body2" className={styles.description}>
            {selected.description}
          </Typography>
        )}

        {selected.blocks.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t("noBlocks")}
          </Typography>
        ) : (
          <List dense disablePadding>
            {selected.blocks.map((block, index) => {
              const label = getSpecialTabBlockLabel(block);
              const canNavigate =
                navigateToBlock && block?.pageId && block?.blockId;
              const key = block?._id || block?.id || index;
              return canNavigate ? (
                <ListItemButton
                  key={key}
                  onClick={() => navigateToBlock(block.pageId, block.blockId)}
                >
                  <ListItemText primary={label} />
                </ListItemButton>
              ) : (
                <ListItem key={key}>
                  <ListItemText primary={label} />
                </ListItem>
              );
            })}
          </List>
        )}
      </div>

      <Drawer
        id={DRAWER_ID}
        anchor="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        // Stay inside the panel, so only the panel is covered (and hidden
        // from screen readers) while the drawer is open
        container={rootEl}
        // Studio may run inside a Bootstrap modal, whose focus handling
        // would fight the drawer's focus trap
        disableEnforceFocus
        sx={{
          position: "absolute",
          "& .MuiBackdrop-root": { position: "absolute" },
        }}
        PaperProps={{
          sx: { position: "absolute", width: "min(260px, 85%)" },
        }}
      >
        <Typography variant="overline" className={styles["drawer-title"]}>
          {t("specialTabs")}
        </Typography>
        <List dense aria-label={t("specialTabs")}>
          {specialTabs.map((tab) => {
            const isSelected = tab.id === selected.id;
            return (
              <ListItemButton
                key={tab.id}
                selected={isSelected}
                aria-current={isSelected ? "true" : undefined}
                onClick={() => onSelect(tab)}
              >
                <ListItemIcon sx={{ minWidth: 32 }}>
                  {isSelected && <CheckIcon fontSize="small" color="primary" />}
                </ListItemIcon>
                <ListItemText primary={tab.name} />
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>
    </div>
  );
};

export default SpecialTabsPanel;
