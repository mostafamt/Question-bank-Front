import React from "react";
import ImageActions from "../../ImageActions/ImageActions";
/** @jsxImportSource @emotion/react */

import styles from "./studioEditor.module.scss";
import StudioAreaSelector from "../StudioAreaSelector/StudioAreaSelector";
import usePinchZoom from "../hooks/usePinchZoom";
import useScrollPageNavigation from "../hooks/useScrollPageNavigation";
import { STORAGE_KEYS } from "../constants";

// On unless the user turned it off
const readScrollPageNav = () => {
  try {
    return localStorage.getItem(STORAGE_KEYS.SCROLL_PAGE_NAV) !== "false";
  } catch {
    return true;
  }
};

const StudioEditor = React.memo(
  React.forwardRef((props, ref) => {
    const {
      areasProperties,
      activePage,
      imageScaleFactor,
      setImageScaleFactor,
      areas,
      setAreas,
      pages,
      onImageLoad,
      showVB,
      onClickToggleVirutalBlocks,
      onClickImage,
      showBlocksStyling,
      chapterId,
      publishLanguage,
      pageContainerRef,
      ocrLanguage,
      setOcrLanguage,
    } = props;

    const studioEditorSelectorRef = React.useRef(null);
    const imageActionsRef = React.useRef(null);
    const editorRef = React.useRef(null);

    usePinchZoom({
      scrollRef: editorRef,
      contentRef: pageContainerRef,
      scale: imageScaleFactor,
      setScale: setImageScaleFactor,
      onZoomed: onImageLoad,
    });

    const [scrollPageNav, setScrollPageNav] = React.useState(readScrollPageNav);
    const toggleScrollPageNav = React.useCallback(() => {
      setScrollPageNav((prev) => {
        try {
          localStorage.setItem(STORAGE_KEYS.SCROLL_PAGE_NAV, `${!prev}`);
        } catch {
          // Not saved; the toggle still works for this session
        }
        return !prev;
      });
    }, []);

    useScrollPageNavigation({
      scrollRef: editorRef,
      activePageIndex: activePage,
      pageCount: pages?.length ?? 0,
      changePage: onClickImage,
      enabled: scrollPageNav,
    });

    React.useImperativeHandle(ref, () => {
      return {
        studioEditorSelectorRef: studioEditorSelectorRef,
        imageActionsRef: imageActionsRef,
      };
    });

    return (
      <div className={styles["studio-editor"]} ref={editorRef}>
        <ImageActions
          imageScaleFactor={imageScaleFactor}
          setImageScaleFactor={setImageScaleFactor}
          areas={areas}
          setAreas={setAreas}
          activePage={activePage}
          areasProperties={areasProperties}
          onImageLoad={onImageLoad}
          ref={imageActionsRef}
          pages={pages}
          onClickImage={onClickImage}
          showVB={showVB}
          onClickToggleVirutalBlocks={onClickToggleVirutalBlocks}
          chapterId={chapterId}
          publishLanguage={publishLanguage}
          ocrLanguage={ocrLanguage}
          setOcrLanguage={setOcrLanguage}
          scrollPageNav={scrollPageNav}
          onToggleScrollPageNav={toggleScrollPageNav}
        />
        <StudioAreaSelector
          {...props}
          showVB={showVB}
          showBlocksStyling={showBlocksStyling}
          ref={studioEditorSelectorRef}
        />
      </div>
    );
  })
);

export default StudioEditor;
