import React from "react";
import MinimizeIcon from "@mui/icons-material/Minimize";
import { getColumnIcon } from "../../../utils/book-icons";
import { getTabLabel } from "../../../utils/tabFiltering";
import { useStore } from "../../../store/store";

import styles from "./bookColumn.module.scss";

const BookColumn2 = (props) => {
  const [columns, setColumns] = React.useState(props.columns);
  const [activeColumn, setActiveColumn] = React.useState(props.columns[0]);
  const { activePage } = props;
  const language = useStore((s) => s.language);

  React.useEffect(() => {
    setColumns(props.columns);
  }, [props.columns]);

  React.useEffect(() => {
    const checkMobile = () => {
      if (window.innerWidth <= 768) {
        setActiveColumn(null);
      }
    };

    checkMobile(); // run on mount
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div
      className={`${styles["book-column"]} ${
        activeColumn ? "" : styles.collapsed
      }`}
      style={
        activeColumn
          ? { flex: `0 0 ${20}%` }
          : {
              flex: `0 0 ${window.innerWidth <= 768 ? 6.6 : 2.6}%`,
              // The tab list scrolls vertically when it's taller than the column
              overflowX: "hidden",
              overflowY: "auto",
            }
      }
    >
      {activeColumn ? (
        <div className={styles.opened}>
          <div className={styles.head}>
            <span>{getTabLabel(activeColumn.label, language)}</span>
            <button
              onClick={() => setActiveColumn(null)}
              title="Minimize panel"
              aria-label="Minimize panel"
            >
              <MinimizeIcon />
            </button>
          </div>
          <div className={styles.body}>
            {React.cloneElement(activeColumn.component, {
              ...activeColumn.props,
              activePage,
            })}
          </div>
        </div>
      ) : (
        <div className={styles.closed}>
          {columns.map((column) => {
            const IconComponent = getColumnIcon(column.id, column.meta?.icon);
            return (
              <button key={column.id} onClick={() => setActiveColumn(column)}>
                <span>{getTabLabel(column.label, language)}</span>
                <IconComponent />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BookColumn2;
