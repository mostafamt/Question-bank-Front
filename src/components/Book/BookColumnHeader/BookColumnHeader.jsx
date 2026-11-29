import React from "react";
import MinimizeIcon from "@mui/icons-material/Minimize";

import styles from "./bookColumnHeader.module.scss";

const BookColumnHeader = (props) => {
  // actions: optional extra controls before minimize (e.g. CustomTabMenu)
  const { columnName, close, actions } = props;

  return (
    <div className={styles["book-column-header"]}>
      <span>{columnName}</span>
      <div className={styles.buttons}>
        {actions}
        <button onClick={close} title="Minimize panel" aria-label="Minimize panel">
          <MinimizeIcon />
        </button>
      </div>
    </div>
  );
};

export default BookColumnHeader;
