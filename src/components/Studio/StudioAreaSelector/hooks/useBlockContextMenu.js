import { useCallback, useEffect, useState } from "react";
import useLongPress from "./useLongPress";
import { useStore } from "../../../../store/store";
import { DELETED } from "../../../../utils/ocr";
import { determineModalForArea } from "../../services/modal.service";
import { getInlinePlayMode } from "../../services/inlinePlayback.service";
import { useInlinePlaybackContext } from "../../context/InlinePlaybackContext";
import { findAreaIndexAtPoint } from "../utils/hitTest";
import {
  BLOCK_ACTIONS,
  SIMPLE_ITEM,
  getBlockActions,
} from "../utils/blockActions";

/**
 * @file useBlockContextMenu.js
 * @description State and handlers for the right-click menu on page blocks.
 * One `onContextMenu` on the page container finds the block under the cursor
 * (see utils/hitTest.js), so every render mode works the same way. On touch
 * screens a long-press opens the same menu (iOS has no long-press
 * `contextmenu`; Android's is de-duplicated).
 * Plan: docs/2026-10-17/BLOCK_CONTEXT_MENU_PLAN.md
 */

/**
 * @param {Object} params
 * @param {boolean} params.enabled - Menu allowed in the current render mode
 * @param {boolean} params.isReaderMode
 * @param {boolean} params.canShowInList - The block list is on screen
 * @param {Object[][]} params.areas
 * @param {Object[][]} params.areasProperties
 * @param {number} params.activePage
 * @param {React.RefObject<HTMLImageElement>} params.imageRef - The page image
 * @param {Function} [params.onPlayBlock] - Reader: (area, areaProps) => void
 * @param {Function} [params.onClickDeleteArea] - Studio: (id) => void
 * @param {Function} [params.updateAreaPropertyById] - Studio: (id, patch) => void
 * @param {boolean} [params.longPressEnabled=true] - Off while a touch drag
 *   should draw instead (author Draw mode)
 */
const useBlockContextMenu = ({
  enabled,
  isReaderMode,
  canShowInList,
  areas,
  areasProperties,
  activePage,
  imageRef,
  onPlayBlock,
  onClickDeleteArea,
  updateAreaPropertyById,
  longPressEnabled = true,
}) => {
  const openModal = useStore((s) => s.openModal);
  // Reader: blocks playing inside their rectangle (useInlinePlayback)
  const inlinePlayback = useInlinePlaybackContext();
  const activeInlineBlockId = inlinePlayback?.active?.blockId;
  // { anchorPosition, area, areaProps, actions }
  const [menu, setMenu] = useState(null);

  const closeMenu = useCallback(() => setMenu(null), []);

  // The menu belongs to a block on this page.
  useEffect(() => {
    setMenu(null);
  }, [activePage]);

  // Finds the block at the event's point and opens the menu there. Returns
  // true when it did (so the caller can suppress the browser's own menu).
  const openMenuAt = useCallback(
    (event) => {
      if (!enabled) return false;
      const image = imageRef?.current;
      if (!image) return false;

      // Keyboard (Menu key / Shift+F10) reports 0,0 — use the focused element instead.
      let { clientX, clientY } = event;
      if (clientX === 0 && clientY === 0 && event.target !== event.currentTarget) {
        const rect = event.target.getBoundingClientRect();
        clientX = rect.left + rect.width / 2;
        clientY = rect.top + rect.height / 2;
      }

      const imageRect = image.getBoundingClientRect();
      const pageAreas = areas[activePage] || [];
      const pageProps = areasProperties[activePage] || [];

      const idx = findAreaIndexAtPoint(
        pageAreas,
        { x: clientX - imageRect.left, y: clientY - imageRect.top },
        { width: imageRect.width, height: imageRect.height },
        (i) =>
          pageProps[i]?.status !== DELETED &&
          (!isReaderMode || Boolean(pageProps[i]?.blockId))
      );
      if (idx === -1) return false; // empty page: keep the browser's menu

      const areaProps = pageProps[idx];
      // A block playing inline keeps the browser's menu (video controls etc.)
      if (isReaderMode && areaProps?.blockId === activeInlineBlockId) {
        return false;
      }
      const area = pageAreas[idx];
      const actions = getBlockActions(areaProps, {
        isReaderMode,
        canShowInList,
        canPlayInline:
          isReaderMode &&
          Boolean(inlinePlayback) &&
          Boolean(getInlinePlayMode(areaProps, area)),
      });
      if (!actions.length) return false;

      setMenu({
        anchorPosition: { top: clientY, left: clientX },
        area,
        areaProps,
        actions,
      });
      return true;
    },
    [
      enabled,
      imageRef,
      areas,
      areasProperties,
      activePage,
      isReaderMode,
      canShowInList,
      inlinePlayback,
      activeInlineBlockId,
    ]
  );

  const { handlers: longPressHandlers, isNativeMenuDuplicate } = useLongPress({
    enabled: enabled && longPressEnabled,
    onLongPress: openMenuAt,
  });

  const onContextMenu = useCallback(
    (event) => {
      // Android Chrome follows our long-press with its own contextmenu
      if (isNativeMenuDuplicate()) {
        event.preventDefault();
        return;
      }
      if (openMenuAt(event)) event.preventDefault();
    },
    [openMenuAt, isNativeMenuDuplicate]
  );

  // The area-drawing library starts a draw/move on any pointerdown and never
  // checks the button, so right-clicks must not reach it.
  const onPointerDownCapture = useCallback(
    (event) => {
      longPressHandlers.onPointerDownCapture(event);
      if (event.button === 2) event.stopPropagation();
    },
    [longPressHandlers]
  );

  const onSelectAction = useCallback(
    (action) => {
      if (!menu) return;
      const { area, areaProps } = menu;
      setMenu(null);

      if (isReaderMode) {
        if (action === BLOCK_ACTIONS.PLAY) onPlayBlock?.(area, areaProps);
        if (action === BLOCK_ACTIONS.PLAY_FULLSCREEN) {
          inlinePlayback?.openFullscreen(areaProps);
        }
        return;
      }

      switch (action) {
        case BLOCK_ACTIONS.PLAY:
          openModal("play-object", { workingArea: areaProps });
          break;
        case BLOCK_ACTIONS.EDIT:
          openModal(areaProps.type !== SIMPLE_ITEM ? "auto-ui" : "quill", {
            workingArea: areaProps,
            updateAreaPropertyById,
          });
          break;
        case BLOCK_ACTIONS.SHOW_IN_LIST:
          updateAreaPropertyById?.(areaProps.id, { open: true });
          // Wait for the row to expand before scrolling to it.
          requestAnimationFrame(() => {
            document
              .querySelector(`[data-area-id="${CSS.escape(String(areaProps.id))}"]`)
              ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          });
          break;
        case BLOCK_ACTIONS.DELETE:
          onClickDeleteArea?.(areaProps.id);
          break;
        default:
          break;
      }
    },
    [
      menu,
      isReaderMode,
      onPlayBlock,
      inlinePlayback,
      openModal,
      updateAreaPropertyById,
      onClickDeleteArea,
    ]
  );

  const areaProps = menu?.areaProps;
  const title = areaProps
    ? [areaProps.label, areaProps.type].filter(Boolean).join(" — ") ||
      "New block"
    : "";
  const labels =
    isReaderMode && areaProps && !determineModalForArea(areaProps).isComplex
      ? { [BLOCK_ACTIONS.PLAY]: "View" }
      : undefined;

  return {
    menuProps: {
      anchorPosition: menu?.anchorPosition || null,
      title,
      actions: menu?.actions || [],
      labels,
      onSelect: onSelectAction,
      onClose: closeMenu,
    },
    onContextMenu,
    onPointerDownCapture,
    onPointerMoveCapture: longPressHandlers.onPointerMoveCapture,
    onPointerUpCapture: longPressHandlers.onPointerUpCapture,
    onPointerCancelCapture: longPressHandlers.onPointerCancelCapture,
    onClickCapture: longPressHandlers.onClickCapture,
  };
};

export default useBlockContextMenu;
