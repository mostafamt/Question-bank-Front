import React from "react";
import clsx from "clsx";
import { default as BootstrapModal } from "react-bootstrap/Modal";
import ModalHeader from "../ModalHeader/ModalHeader";
import QuillEditor from "react-quill";
import { quillModules, quillFormats } from "../../../utils/quill";

import styles from "./quillModal.module.scss";

/** Reader: no toolbar, nothing to edit */
const READ_ONLY_MODULES = { toolbar: false };

/**
 * QuillModal Component
 * Rich text editor modal for editing text content in areas
 * Now supports extended font options (Phase 1: System fonts)
 *
 * `readOnly` (reader): shows the content without the toolbar and without
 * editing, titled with the block's name instead of "Edit Text".
 */
const QuillModal = (props) => {
  const { workingArea, updateAreaPropertyById, readOnly = false } = props;
  const [value, setValue] = React.useState(
    workingArea?.typeOfLabel === "image"
      ? `<img src=${workingArea.image} />`
      : workingArea?.contentType === "Picture"
      ? `<img src=${workingArea.contentValue} />`
      : workingArea?.text || workingArea.contentValue
  );

  const onChange = (value) => {
    if (readOnly) return;
    setValue(value);
    updateAreaPropertyById(workingArea.id, { text: value });
  };

  return (
    <div
      className={clsx(styles["quill-modal"], readOnly && styles["read-only"])}
    >
      <ModalHeader>
        {readOnly
          ? workingArea?.label || workingArea?.contentType || "Text"
          : "Edit Text"}
      </ModalHeader>
      <BootstrapModal.Body>
        <QuillEditor
          className={styles.editor}
          theme="snow"
          value={value}
          onChange={onChange}
          readOnly={readOnly}
          modules={readOnly ? READ_ONLY_MODULES : quillModules}
          formats={quillFormats}
        />
      </BootstrapModal.Body>
    </div>
  );
};

export default QuillModal;
