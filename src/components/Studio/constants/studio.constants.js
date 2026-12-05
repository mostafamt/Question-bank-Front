/**
 * @file studio.constants.js
 * @description General constants for Studio component
 */

/**
 * Timeout values (in milliseconds)
 */
export const TIMEOUTS = {
  /** Delay for image load recalculation after zoom */
  IMAGE_LOAD_DELAY: 10,

  /** Delay for virtual blocks toggle */
  VIRTUAL_BLOCKS_TOGGLE_DELAY: 20,

  /** Delay for page navigation recalculation */
  PAGE_NAVIGATION_DELAY: 50,

  /** Delay for area recalculation after post-submit state resync */
  POST_SUBMIT_SYNC_DELAY: 50,

  /** Debounce for area recalculation after the page image is resized */
  RESIZE_RECALCULATE_DEBOUNCE: 150,
};

/**
 * Pinch-to-zoom limits for the page (imageScaleFactor, 1 = fit width)
 */
export const PINCH_ZOOM = {
  MIN: 0.5,
  MAX: 3,
};

/**
 * Scroll past the top / bottom of the page to move to the previous / next page
 */
export const SCROLL_PAGE_NAV = {
  /** Distance (px) from the edge that still counts as "at the edge" */
  EDGE_TOLERANCE: 2,
  /** Wheel delta (px) to accumulate past the edge before the page changes */
  OVERSCROLL_THRESHOLD: 150,
  /** Idle time (ms) between wheel events that resets the accumulator */
  ACCUMULATOR_RESET_MS: 300,
  /** Input is ignored this long (ms) after a page change (trackpad inertia) */
  PAGE_CHANGE_COOLDOWN_MS: 600,
  /** Finger travel (px) at the edge that changes the page */
  TOUCH_SWIPE_THRESHOLD: 80,
};

/**
 * Play blocks inside their rectangle on the page (reader mode).
 * See docs/2026-12-05/INLINE_BLOCK_PLAYBACK_PLAN.md
 */
export const INLINE_PLAYBACK = {
  /** Minimum on-screen size (px) to play inline; smaller → modal */
  MIN_SIZE: {
    video: { width: 200, height: 110 },
    object: { width: 250, height: 180 },
    text: { width: 120, height: 40 },
  },
  /** Rectangle width (px) below which the toolbar only shows on hover/focus */
  TOOLBAR_MIN_WIDTH: 120,
  /** Audio rectangle width (px) from which the elapsed time is shown */
  AUDIO_TIME_MIN_WIDTH: 160,
};

/**
 * Local storage keys
 */
export const STORAGE_KEYS = {
  /** Key for storing active page index */
  AUTHOR_PAGE: "author_page",
  /** Prefix for reader page bookmarks; full key is `${prefix}_${chapterId}` */
  READER_BOOKMARKS: "reader_bookmarks",
  /** Prefix for the reader's own virtual blocks; full key is `${prefix}_${chapterId}` */
  READER_VBLOCKS: "reader_vblocks",
  /** Prefix for the reader's own Enriching Content items; full key is `${prefix}_${chapterId}` */
  READER_ENRICHING: "reader_enriching",
  /** Reader narration speed (global, not per chapter) */
  READER_NARRATION_RATE: "reader_narration_rate",
  /** Scroll past the page edge to change pages, "true" | "false" (global) */
  SCROLL_PAGE_NAV: "scroll_page_nav",
  /** Logged-in session: { token, user } from POST /login */
  AUTH: "auth",
};

/**
 * Content types a reader may add to virtual blocks and Enriching Content
 * (no library objects or AutoGen)
 */
export const READER_VBLOCK_CONTENT_TYPES = ["text", "link"];

/**
 * Default values
 */
export const DEFAULTS = {
  /** Default active page index */
  ACTIVE_PAGE_INDEX: 0,

  /** Default image scale factor */
  IMAGE_SCALE_FACTOR: 1,

  /** Default coordinate unit */
  COORDINATE_UNIT: "px",

  /** Default color index */
  COLOR_INDEX: 0,
};

/**
 * OCR language codes
 */
export const OCR_LANGUAGES = {
  ENGLISH: "eng",
  ARABIC: "ara",
};

/**
 * Language codes
 */
export const LANGUAGE_CODES = {
  ENGLISH: "en",
  ARABIC: "ar",
};

/**
 * Area status values
 */
export const AREA_STATUS = {
  ACTIVE: "active",
  DELETED: "deleted", // Also defined in utils/ocr.js as DELETED
};

/**
 * Composite block naming
 */
export const COMPOSITE_BLOCK = {
  /** Prefix for auto-generated composite block names */
  NAME_PREFIX: "Composite Block",

  /** Length of UUID slice for block names */
  UUID_SLICE_LENGTH: 8,
};

/**
 * Scroll behavior constants
 */
export const SCROLL = {
  /** Offset percentage for thumbnail scrolling (3% of container height) */
  THUMBNAIL_OFFSET_PERCENT: 0.03,

  /** Offset percentage for sticky toolbar (50% of container height) */
  STICKY_TOOLBAR_OFFSET_PERCENT: 0.5,
};

/**
 * Content type categories
 */
export const CONTENT_TYPE_CATEGORIES = {
  OBJECT: "object",
  TEXT: "text",
};

/**
 * Icon font sizes
 */
export const ICON_SIZES = {
  SMALL: "small",
  MEDIUM: "medium",
  LARGE: "large",
};

/**
 * Coordinate conversion ratios
 */
export const COORDINATE_RATIOS = {
  /** Conversion factor from percentage to pixels */
  PERCENT_TO_PX: 100,
};

export const QUESTION = "Question";
export const ILLUSTRATIVE_OBJECT = "Illustrative object";

/**
 * White fallback image (SVG data URI) for pages without URL
 * Dimensions: 929x1173px, allows area selection on blank canvas
 */
export const WHITE_PAGE_FALLBACK = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="929" height="1173"%3E%3Crect fill="white" width="929" height="1173"/%3E%3C/svg%3E';

/**
 * File types accepted by the thumbnails "add" upload action
 */
export const UPLOAD_FILE_TYPES = {
  ACCEPT: "image/*,application/pdf",
  PDF_MIME: "application/pdf",
};
