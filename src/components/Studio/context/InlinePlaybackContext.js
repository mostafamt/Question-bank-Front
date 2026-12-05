/**
 * @file InlinePlaybackContext.js
 * @description Shares the reader's inline block playback (useInlinePlayback)
 * with the page renderer and the block context menu.
 * Value shape: { active, playInline, stopInline, openFullscreen }.
 */

import { createContext, useContext } from "react";

const InlinePlaybackContext = createContext(null);

export const useInlinePlaybackContext = () => useContext(InlinePlaybackContext);

export default InlinePlaybackContext;
