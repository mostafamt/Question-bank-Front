import React, { useState } from "react";
import {
  CircularProgress,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import AddIcon from "@mui/icons-material/Add";
import styles from "../ChapterSelect/chapterSelect.module.scss";

const BookSelect = ({ label, books, value, loading, onSelect, onNewBook, error }) => {
  const [menuAnchor, setMenuAnchor] = useState(null);

  const selectedBook = books?.find((b) => b._id === value);

  const openMenu = (e) => setMenuAnchor(e.currentTarget);
  const closeMenu = () => setMenuAnchor(null);

  const handleSelect = (id) => {
    onSelect(id);
    closeMenu();
  };

  const handleNewBook = () => {
    onNewBook();
    closeMenu();
  };

  return (
    <label className={styles.wrap}>
      <span>{label}</span>
      {loading ? (
        <CircularProgress size="1.5rem" />
      ) : (
        <button type="button" className={styles.trigger} onClick={openMenu}>
          <span className={!selectedBook ? styles.placeholder : ""}>
            {selectedBook?.title ?? "--Select an option--"}
          </span>
          <ArrowDropDownIcon fontSize="small" />
        </button>
      )}
      {error && <p className={styles.error}>{error}</p>}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={closeMenu}
        PaperProps={{ sx: { minWidth: menuAnchor?.offsetWidth, maxHeight: 400 } }}
      >
        <MenuItem onClick={handleNewBook}>
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="New Book" />
        </MenuItem>
        {books?.length > 0 && <Divider />}
        {books?.map((book) => (
          <MenuItem
            key={book._id}
            selected={value === book._id}
            onClick={() => handleSelect(book._id)}
          >
            <ListItemText primary={book.title} />
          </MenuItem>
        ))}
      </Menu>
    </label>
  );
};

export default BookSelect;
