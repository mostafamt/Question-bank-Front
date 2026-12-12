import React from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Collapse from "@mui/material/Collapse";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

import styles from "./glossaryListItem.module.scss";

const GlossaryListItem = (props) => {
  const {
    item,
    handleClick,
    idx,
    open,
    onEdit,
    onDelete,
    onMoveUp,
    onMoveDown,
    reader,
  } = props;

  const hasReferences = item?.references?.length > 0;

  const handleEdit = (e) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(item);
    }
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(item._id);
    }
  };

  const handleMoveUp = (e) => {
    e.stopPropagation();
    if (onMoveUp && hasReferences) {
      onMoveUp(item);
    }
  };

  const handleMoveDown = (e) => {
    e.stopPropagation();
    if (onMoveDown && hasReferences) {
      onMoveDown(item);
    }
  };

  return (
    <div data-glossary-idx={idx}>
      <ListItemButton onClick={() => handleClick(idx)} sx={{ p: 0 }}>
        <ListItemIcon sx={{ minWidth: 0 }}>
          {open[idx] ? <ExpandLess /> : <ExpandMore />}
        </ListItemIcon>
        <ListItemText
          primary={item.term}
          sx={{ fontWeight: "bold", "& > span": { fontWeight: "bold" } }}
        />

        {/* Action Buttons */}
        <Box className={styles["actions"]}>
          {/* <IconButton size="small" onClick={handlePlay}>
            <PlayArrowIcon fontSize="small" />
          </IconButton> */}

          {!reader && (
            <Tooltip title="Edit term">
              <IconButton size="small" aria-label="Edit term" onClick={handleEdit}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {reader && (
            <Box className={styles["up-down"]}>
              <Tooltip title="Go to term in page">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Go to term in page"
                    onClick={handleMoveUp}
                    disabled={!hasReferences}
                    sx={{ opacity: hasReferences ? 1 : 0.3 }}
                  >
                    <KeyboardArrowUpIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Go to term in page">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Go to term in page"
                    onClick={handleMoveDown}
                    disabled={!hasReferences}
                    sx={{ opacity: hasReferences ? 1 : 0.3 }}
                  >
                    <KeyboardArrowDownIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          )}

          {!reader && (
            <Tooltip title="Delete term">
              <IconButton
                size="small"
                aria-label="Delete term"
                onClick={handleDelete}
              >
                <DeleteIcon fontSize="small" color="error" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </ListItemButton>
      <Collapse in={open[idx]} timeout="auto" unmountOnExit>
        <List component="div" disablePadding>
          <Box sx={{ pl: 1, mb: 1 }}>
            <div>{item.definition}</div>
          </Box>
        </List>
      </Collapse>
    </div>
  );
};

export default GlossaryListItem;
