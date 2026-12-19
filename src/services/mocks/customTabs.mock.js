/**
 * @file customTabs.mock.js
 * @description localStorage-backed stand-in for the custom tabs backend.
 * Mirrors the contract in docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md (§4) so
 * the UI can be built before the real endpoints exist.
 *
 * Errors are thrown in the same shape as an axios error
 * ({ message, response: { status, data: { message } } }) so callers handle
 * mock and real failures the same way.
 */

import { v4 as uuidv4 } from "uuid";

const STORAGE_KEY = "custom-tabs-mock-v1";
const MOCK_DELAY_MS = 300;

export const CUSTOM_TAB_KEY_PREFIX = "custom-";
export const CUSTOM_TAB_POSITIONS = ["left", "right"];
export const CUSTOM_TAB_CONTENT_TYPES = ["objects", "mixed"];
export const CUSTOM_TAB_MODES = ["studio", "reader"];

// Used when localStorage is unavailable (private window, blocked storage)
let memoryDb = null;

const emptyDb = () => ({ tabs: [], items: {} });

const readDb = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (error) {
    // fall through to the in-memory copy
  }
  return memoryDb || emptyDb();
};

const writeDb = (db) => {
  memoryDb = db;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    // keep the in-memory copy only
  }
};

const delay = () =>
  new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

const mockError = (status, message) => {
  const error = new Error(message);
  error.response = { status, data: { message } };
  return error;
};

const clone = (value) => JSON.parse(JSON.stringify(value));

const itemsKey = (chapterId, tabId) => `${chapterId}:${tabId}`;

const sortTabs = (tabs) =>
  [...tabs].sort((a, b) =>
    a.position === b.position
      ? a.order - b.order
      : CUSTOM_TAB_POSITIONS.indexOf(a.position) -
        CUSTOM_TAB_POSITIONS.indexOf(b.position)
  );

const findTab = (db, bookId, tabId) => {
  const tab = db.tabs.find((t) => t.bookId === bookId && t._id === tabId);
  if (!tab) throw mockError(404, "Custom tab not found");
  return tab;
};

const normalizeLabel = (label) => ({
  en: (label?.en || "").trim(),
  ar: (label?.ar || "").trim(),
});

const validateTab = (db, bookId, tab) => {
  if (!tab.label.en) throw mockError(400, "English label is required");
  if (tab.label.en.length > 40) {
    throw mockError(400, "Label must be 40 characters or less");
  }
  if (!CUSTOM_TAB_POSITIONS.includes(tab.position)) {
    throw mockError(400, `Invalid position: ${tab.position}`);
  }
  if (!CUSTOM_TAB_CONTENT_TYPES.includes(tab.contentType)) {
    throw mockError(400, `Invalid content type: ${tab.contentType}`);
  }
  if (
    !Array.isArray(tab.modes) ||
    tab.modes.some((mode) => !CUSTOM_TAB_MODES.includes(mode))
  ) {
    throw mockError(400, "Invalid modes");
  }

  const duplicate = db.tabs.some(
    (t) =>
      t.bookId === bookId &&
      t._id !== tab._id &&
      t.label.en.toLowerCase() === tab.label.en.toLowerCase()
  );
  if (duplicate) {
    throw mockError(409, `A tab named "${tab.label.en}" already exists`);
  }
};

export const mockGetCustomTabs = async (bookId) => {
  await delay();
  const db = readDb();
  return clone(sortTabs(db.tabs.filter((t) => t.bookId === bookId)));
};

// position, order and key are managed by the server and cannot be patched
const PATCHABLE_FIELDS = ["label", "icon", "contentType", "modes", "enabled"];

export const mockUpdateCustomTab = async (bookId, tabId, patch) => {
  await delay();
  const db = readDb();
  const tab = findTab(db, bookId, tabId);

  const next = { ...tab };
  PATCHABLE_FIELDS.forEach((field) => {
    if (patch[field] !== undefined) next[field] = patch[field];
  });
  // A partial label ({ ar } only) keeps the other language
  next.label = normalizeLabel({ ...tab.label, ...patch.label });
  next.updatedAt = new Date().toISOString();

  validateTab(db, bookId, next);
  db.tabs = db.tabs.map((t) => (t._id === tabId ? next : t));
  writeDb(db);
  return clone(next);
};

export const mockReorderCustomTabs = async (bookId, { position, ids }) => {
  await delay();
  const db = readDb();
  const sameSide = db.tabs.filter(
    (t) => t.bookId === bookId && t.position === position
  );

  const sameIds =
    ids.length === sameSide.length &&
    sameSide.every((t) => ids.includes(t._id));
  if (!sameIds) {
    throw mockError(400, "ids must list every custom tab in that sidebar");
  }

  db.tabs = db.tabs.map((t) =>
    t.bookId === bookId && t.position === position
      ? { ...t, order: ids.indexOf(t._id) + 1 }
      : t
  );
  writeDb(db);
  return clone(
    sortTabs(db.tabs.filter((t) => t.bookId === bookId && t.position === position))
  );
};

export const mockDeleteCustomTab = async (bookId, tabId) => {
  await delay();
  const db = readDb();
  findTab(db, bookId, tabId);

  db.tabs = db.tabs.filter((t) => t._id !== tabId);
  // Cascade: remove this tab's content from every chapter
  Object.keys(db.items).forEach((key) => {
    if (key.endsWith(`:${tabId}`)) delete db.items[key];
  });
  writeDb(db);
};

export const mockGetCustomTabItems = async (chapterId, tabId) => {
  await delay();
  const db = readDb();
  if (!db.tabs.some((t) => t._id === tabId)) {
    throw mockError(404, "Custom tab not found");
  }
  return clone(db.items[itemsKey(chapterId, tabId)] || []);
};

export const mockSaveCustomTabItems = async (chapterId, tabId, items) => {
  await delay();
  const db = readDb();
  if (!db.tabs.some((t) => t._id === tabId)) {
    throw mockError(404, "Custom tab not found");
  }
  db.items[itemsKey(chapterId, tabId)] = clone(items);
  writeDb(db);
  return { message: "Tab content saved" };
};

/**
 * Test/dev helper: store tabs for a book directly. Authors can no longer add
 * tabs from the UI, so this is the only way to create them in the mock.
 * @param {string} bookId
 * @param {Object[]} tabs - Partial tabs; label.en and position are needed
 * @returns {Object[]} The stored tabs
 */
export const seedCustomTabsMock = (bookId, tabs) => {
  const db = readDb();
  const now = new Date().toISOString();
  const seeded = tabs.map((body) => {
    const _id = body._id || uuidv4();
    const sameSide = db.tabs.filter(
      (t) => t.bookId === bookId && t.position === body.position
    );
    const tab = {
      _id,
      bookId,
      key: `${CUSTOM_TAB_KEY_PREFIX}${_id}`,
      label: normalizeLabel(body.label),
      icon: body.icon || "Bookmark",
      contentType: body.contentType || "objects",
      position: body.position,
      order: sameSide.reduce((max, t) => Math.max(max, t.order), 0) + 1,
      modes: body.modes || ["studio", "reader"],
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    validateTab(db, bookId, tab);
    db.tabs.push(tab);
    return tab;
  });
  writeDb(db);
  return clone(seeded);
};

/** Test/dev helper: wipe all mock data */
export const resetCustomTabsMock = () => {
  memoryDb = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // nothing stored
  }
};
