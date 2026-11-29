/**
 * @file CustomTabMenu.jsx
 * @description "⋮" menu for an open custom tab: edit, reorder, show/hide in
 * the Reader, and delete (with confirmation). Renders nothing for built-in
 * tabs or when no actions are given (Reader mode).
 * See docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md (Phase 5).
 */

import React from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import EditIcon from "@mui/icons-material/Edit";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import DeleteIcon from "@mui/icons-material/Delete";
import { useCustomTabsText } from "../../../utils/customTabs.i18n";
import { getTabLabel } from "../../../utils/tabFiltering";

/**
 * @typedef {Object} CustomTabActions
 * @property {(tab: Object) => void} onEdit - Open the edit dialog
 * @property {(tab: Object, direction: "up"|"down") => void} onMove
 * @property {(tab: Object) => void} onToggleReader - Show/hide in the Reader
 * @property {(tab: Object) => Promise<boolean>} onDelete
 */

/**
 * @param {Object} props
 * @param {Object} props.column - The open column (custom ones have isCustom/meta)
 * @param {Object[]} props.columns - All columns of the same sidebar
 * @param {CustomTabActions} [props.actions]
 * @param {Function} [props.onBeforeDelete] - Collapse the panel; called before
 *   deleting so the column doesn't jump to another tab when this one vanishes
 */
const CustomTabMenu = ({ column, columns, actions, onBeforeDelete }) => {
  const [anchor, setAnchor] = React.useState(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const { t, language } = useCustomTabsText();

  if (!actions || !column?.isCustom) return null;

  const tab = column.meta;
  const siblings = columns.filter((c) => c.isCustom);
  const index = siblings.findIndex((c) => c.id === column.id);
  const isFirst = index <= 0;
  const isLast = index === siblings.length - 1;
  const isVisibleInReader = tab.modes.includes("reader");

  // Close the menu, then act
  const run = (action) => () => {
    setAnchor(null);
    action();
  };

  const onConfirmDelete = () => {
    setConfirmOpen(false);
    onBeforeDelete?.();
    actions.onDelete(tab);
  };

  const menuId = `custom-tab-menu-${tab._id}`;

  return (
    <>
      <Tooltip title={t("tabOptions")}>
        <IconButton
          size="small"
          aria-label={t("tabOptions")}
          aria-haspopup="true"
          aria-controls={anchor ? menuId : undefined}
          aria-expanded={anchor ? "true" : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        <MenuItem onClick={run(() => actions.onEdit(tab))}>
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t("edit")}</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={isFirst}
          onClick={run(() => actions.onMove(tab, "up"))}
        >
          <ListItemIcon>
            <ArrowUpwardIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t("moveUp")}</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={isLast}
          onClick={run(() => actions.onMove(tab, "down"))}
        >
          <ListItemIcon>
            <ArrowDownwardIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t("moveDown")}</ListItemText>
        </MenuItem>
        <MenuItem onClick={run(() => actions.onToggleReader(tab))}>
          <ListItemIcon>
            {isVisibleInReader ? (
              <VisibilityOffIcon fontSize="small" />
            ) : (
              <VisibilityIcon fontSize="small" />
            )}
          </ListItemIcon>
          <ListItemText>
            {isVisibleInReader ? t("hideInReader") : t("showInReader")}
          </ListItemText>
        </MenuItem>
        <MenuItem
          onClick={run(() => setConfirmOpen(true))}
          sx={{ color: "error.main" }}
        >
          <ListItemIcon>
            <DeleteIcon fontSize="small" color="error" />
          </ListItemIcon>
          <ListItemText>{t("deleteTab")}</ListItemText>
        </MenuItem>
      </Menu>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        aria-labelledby={`${menuId}-delete-title`}
      >
        <DialogTitle id={`${menuId}-delete-title`}>
          {t("deleteTitle", { name: getTabLabel(tab.label, language) })}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>{t("deleteBody")}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)} autoFocus>
            {t("cancel")}
          </Button>
          <Button color="error" variant="contained" onClick={onConfirmDelete}>
            {t("delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CustomTabMenu;
