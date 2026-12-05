/**
 * @file inlinePlayback.service.js
 * @description Decides whether a reader block plays inside its rectangle on
 * the page, and what it plays. See docs/2026-12-05/INLINE_BLOCK_PLAYBACK_PLAN.md
 */

import { determineModalForArea } from "./modal.service";
import { INLINE_PLAYBACK } from "../constants";
import { isEmptyHtml } from "../../../utils/sanitize";

export const INLINE_MODES = {
  AUDIO: "audio",
  IMAGE: "image",
  VIDEO: "video",
  OBJECT: "object",
  TEXT: "text",
};

const isBigEnough = (mode, { width, height } = {}) => {
  const min = INLINE_PLAYBACK.MIN_SIZE[mode];
  if (!min) return true;
  return width >= min.width && height >= min.height;
};

/**
 * What the block would play: the inline mode and its source (URL, object id
 * for objects, HTML for text), ignoring the rectangle size. Blocks without
 * content return null.
 *
 * @param {Object} areaProps - The block's areasProperties entry
 * @returns {{mode: string, src: string}|null}
 */
export function getInlineContent(areaProps) {
  if (!areaProps) return null;

  // Object ids win, the same as the modal routing in usePlayBlock
  if (determineModalForArea(areaProps).isComplex) {
    return { mode: INLINE_MODES.OBJECT, src: areaProps.text };
  }

  const sources = {
    [INLINE_MODES.AUDIO]: areaProps.audio || areaProps.text,
    [INLINE_MODES.VIDEO]: areaProps.video || areaProps.text,
    [INLINE_MODES.IMAGE]: areaProps.image,
    [INLINE_MODES.TEXT]: isEmptyHtml(areaProps.text) ? "" : areaProps.text,
  };
  const mode = areaProps.typeOfLabel;
  if (!(mode in sources) || !sources[mode]) return null;
  return { mode, src: sources[mode] };
}

/**
 * The inline mode for a block, or null when it should open in a modal
 * (missing content, or a rectangle too small for that kind of content).
 *
 * @param {Object} areaProps - The block's areasProperties entry
 * @param {{width: number, height: number}} size - On-screen size in px
 * @returns {string|null} An INLINE_MODES value or null
 */
export function getInlinePlayMode(areaProps, size) {
  const content = getInlineContent(areaProps);
  if (!content || !isBigEnough(content.mode, size)) return null;
  return content.mode;
}
