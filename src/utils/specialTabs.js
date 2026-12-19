/**
 * @file specialTabs.js
 * @description Helpers for a chapter's special tabs, which come from
 * GET /chapters/:chapterId (`specialTabs`).
 * See docs/2026-12-19/SPECIAL_TABS_PLAN.md.
 *
 * Shape from the backend: { id, name, description, blocks: [] }.
 */

/**
 * Clean up the backend's special tabs: drop entries without an id or name,
 * trim names and default the optional fields. Keeps the backend's order.
 *
 * @param {Array} [specialTabs]
 * @returns {Array<{ id: string, name: string, description: string,
 *   blocks: Array }>}
 */
export const normalizeSpecialTabs = (specialTabs) => {
  if (!Array.isArray(specialTabs)) return [];

  return specialTabs
    .filter((tab) => tab?.id && typeof tab.name === "string" && tab.name.trim())
    .map((tab) => ({
      ...tab,
      name: tab.name.trim(),
      description: tab.description || "",
      blocks: Array.isArray(tab.blocks) ? tab.blocks : [],
    }));
};

/**
 * Display text for a block. The block shape isn't defined by the backend
 * yet, so try the usual fields.
 *
 * @param {Object|string} block
 * @returns {string}
 */
export const getSpecialTabBlockLabel = (block) => {
  if (typeof block === "string") return block;
  return (
    block?.title ||
    block?.name ||
    block?.label ||
    block?.type ||
    block?._id ||
    block?.id ||
    ""
  );
};
