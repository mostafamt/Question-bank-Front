/**
 * @file useInlinePlayback.js
 * @description Reader: which block is playing inside its rectangle on the
 * page. One block at a time; stops on page change, Esc and a click outside
 * the blocks; pauses reader narration / music when a block starts, and stops
 * the block when either of them is started again.
 * See docs/2026-12-05/INLINE_BLOCK_PLAYBACK_PLAN.md
 */

import React from "react";
import {
  getInlineContent,
  getInlinePlayMode,
} from "../services/inlinePlayback.service";
import { NARRATION_STATUS } from "./useReaderNarration";

const { PLAYING } = NARRATION_STATUS;

/**
 * Clicks that keep the player open: the player itself, another block (it
 * starts that block instead), and popups such as the block context menu or
 * the full screen modal, which render outside the page.
 */
const KEEP_OPEN_ON_CLICK = [
  "[data-inline-player]",
  "[data-block-id]",
  ".MuiPopover-root",
  ".MuiModal-root",
  ".MuiPopper-root",
  ".modal",
].join(", ");

/** Focus the block's page button again (it replaces the closed player) */
const focusBlockButton = (blockId) => {
  requestAnimationFrame(() => {
    document
      .querySelector(`[data-block-id="${CSS.escape(String(blockId))}"]`)
      ?.focus();
  });
};

/**
 * @param {Object} params
 * @param {number} params.activePageIndex
 * @param {boolean} params.enabled - Reader mode
 * @param {Object} [params.readerAudio] - useReaderAudioEngine value
 * @returns {{
 *   active: {blockId: string, mode: string, src: string, areaProps: Object}|null,
 *   playInline: (area: Object, areaProps: Object) => boolean,
 *   stopInline: (options?: {restoreFocus?: boolean}) => void,
 * }}
 */
const useInlinePlayback = ({ activePageIndex, enabled, readerAudio }) => {
  const [active, setActive] = React.useState(null);
  const activeRef = React.useRef(null);
  activeRef.current = active;

  const narration = readerAudio?.narration;
  const music = readerAudio?.music;

  const stopInline = React.useCallback(({ restoreFocus = false } = {}) => {
    const current = activeRef.current;
    if (!current) return;
    setActive(null);
    if (restoreFocus) focusBlockButton(current.blockId);
  }, []);

  /**
   * Start a block inline. Returns false when it can't play inline (text,
   * no content, rectangle too small) so the caller opens the modal instead.
   */
  const playInline = React.useCallback(
    (area, areaProps) => {
      if (!enabled || !areaProps?.blockId) return false;
      const mode = getInlinePlayMode(areaProps, {
        width: area?.width,
        height: area?.height,
      });
      if (!mode) return false;

      if (narration?.status === PLAYING) narration.pause();
      if (music?.status === PLAYING) music.pause();

      setActive({
        blockId: areaProps.blockId,
        mode,
        src: getInlineContent(areaProps).src,
        areaProps,
      });
      return true;
    },
    [enabled, narration, music]
  );

  // A new page (or leaving reader mode) ends the playback
  React.useEffect(() => {
    setActive(null);
  }, [activePageIndex, enabled]);

  // Esc closes the player
  React.useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") stopInline({ restoreFocus: true });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, stopInline]);

  // A click anywhere but a block closes the player
  React.useEffect(() => {
    if (!active) return undefined;
    const onClick = (event) => {
      if (event.button !== 0) return;
      if (event.target?.closest?.(KEEP_OPEN_ON_CLICK)) return;
      stopInline();
    };
    // Capture: runs before the target's handlers (and their stopPropagation),
    // while menus closing on this click are still in the DOM
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [active, stopInline]);

  // Narration / music started again → stop the block. Only a change *to*
  // playing counts: right after a block starts, narration is still reported
  // as playing until its pause lands.
  const previousStatusRef = React.useRef({});
  React.useEffect(() => {
    const previous = previousStatusRef.current;
    const started =
      (narration?.status === PLAYING && previous.narration !== PLAYING) ||
      (music?.status === PLAYING && previous.music !== PLAYING);
    previousStatusRef.current = {
      narration: narration?.status,
      music: music?.status,
    };
    if (started) stopInline();
  }, [narration?.status, music?.status, stopInline]);

  return { active, playInline, stopInline };
};

export default useInlinePlayback;
