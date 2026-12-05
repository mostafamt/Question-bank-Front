# Scroll-to-Navigate Pages (Author & Reader Modes) — Plan

**Date:** 2026-12-05
**Status:** Draft for review

## Goal

When the user scrolls the page in the Studio editor (both **author** and **reader** modes) and is already at the **bottom** of the current page, continuing to scroll down moves to the **next page**. When already at the **top**, continuing to scroll up moves to the **previous page**.

- Next page opens scrolled to the **top**.
- Previous page opens scrolled to the **bottom** (so reading feels continuous).
- No change at the first page (scrolling up) or last page (scrolling down).

## Where this lives in the code

Both modes render through the same `Studio` component, so one implementation covers both.

| Piece | Location | Role |
|---|---|---|
| Scroll container | `src/components/Studio/StudioEditor/StudioEditor.jsx` (`editorRef`, `.studio-editor` with `overflow: scroll`) | Element that scrolls the page image |
| Page state | `src/components/Studio/hooks/usePageNavigation.js` (`activePageIndex`, `changePageByIndex`) | Changing the page |
| Wiring | `src/components/Studio/Studio.jsx` (passes `onClickImage={changePageByIndex}`, `pages`, `activePageIndex` to `StudioEditor`) | Source of props |
| Existing prev/next | `src/components/ImageActions/ImageActions.jsx` (`onClickPreviousPage` / `onClickNextPage`) | Same bounds logic we reuse |
| Similar hook pattern | `src/components/Studio/hooks/usePinchZoom.js` | Native listeners on the scroller, refs for latest values |
| Constants | `src/components/Studio/constants/studio.constants.js` | New thresholds go here |

## Design

### 1. New hook: `useScrollPageNavigation`

File: `src/components/Studio/hooks/useScrollPageNavigation.js`, exported from `hooks/index.js`.

```js
useScrollPageNavigation({
  scrollRef,          // editorRef in StudioEditor
  activePageIndex,
  pageCount,          // pages.length
  changePage,         // changePageByIndex (onClickImage)
  enabled,            // false while drawing / pinching / modal open
});
```

It attaches native listeners to the scroller (like `usePinchZoom`) and keeps the latest props in refs so listeners are registered once.

### 2. Detecting "push past the edge"

A plain "reached the bottom" check is not enough — reaching the end by scrolling would immediately flip the page and the user couldn't see the last lines. So we require **extra intent at the edge**:

- **Mouse wheel / trackpad (`wheel` event):**
  - `atBottom = scrollTop + clientHeight >= scrollHeight - EDGE_TOLERANCE`
  - `atTop = scrollTop <= EDGE_TOLERANCE`
  - If at bottom and `deltaY > 0` (or at top and `deltaY < 0`), add `deltaY` to an "overscroll accumulator". When `|accumulator| >= OVERSCROLL_THRESHOLD` → change page.
  - Reset the accumulator when the direction changes, when the user is not at an edge, or after `ACCUMULATOR_RESET_MS` of no wheel events.
  - Normalize `deltaMode` (lines/pages → pixels) so Firefox behaves like Chrome.
  - Trackpads send many small events with inertia; the accumulator + cooldown handles this.
- **Touch (`touchstart` / `touchmove` / `touchend`):**
  - Only one-finger gestures (two fingers belong to `usePinchZoom`).
  - Record the start Y and whether the scroller was at the edge on `touchstart`.
  - On `touchend`, if it started at the bottom edge and the finger moved up more than `TOUCH_SWIPE_THRESHOLD` px → next page (mirror for top/previous).
- **Page shorter than viewport (no scrollbar):** `atTop` and `atBottom` are both true, so any wheel past the threshold flips the page in that direction. This is the expected behavior.

### 3. Cooldown / lock

After a page change, ignore input for `PAGE_CHANGE_COOLDOWN_MS` (~600 ms) so trackpad inertia doesn't skip several pages. Also reset the accumulator.

### 4. Scroll position after the change

Changing pages swaps the image but the scroller element stays, so its `scrollTop` is kept. The hook stores the direction in a ref (`pendingEdgeRef = "top" | "bottom"`) and applies it once the new page has rendered:

- Next page → `scrollTop = 0`
- Previous page → `scrollTop = scrollHeight` (bottom)

Apply this in a `useLayoutEffect` on `activePageIndex`, and again after the page image loads (`onImageLoad`), because `scrollHeight` is only correct once the new image has its size. Only apply when the change came from scrolling, so thumbnail / button navigation keeps its current behavior (or decide to always reset to top — see open questions).

### 5. When the feature must be disabled

Pass `enabled = false` (or return early) when:

- The user is drawing/resizing an area in author mode (area selector drag), or in white-out mode — wheel during a drag must not change the page.
- A pinch gesture is in progress, or `ctrlKey` is held on `wheel` (browser zoom / trackpad pinch).
- A modal is open (`useStore().modal.opened`).
- The wheel event's target is inside a nested scrollable element (e.g. a popup, menu or block overlay with its own scroll) that can still scroll in that direction — check with `event.target.closest(...)` and that element's own scroll position.
- Horizontal wheel (`|deltaX| > |deltaY|`) — ignore.

### 6. Optional visual hint (recommended)

While the accumulator is filling, show a small indicator at the top/bottom edge of the editor ("Keep scrolling for next page" with a progress bar driven by `accumulator / OVERSCROLL_THRESHOLD`). This makes the behavior discoverable and avoids "the page jumped on its own" surprises. Can be shipped in a second step.

### 7. Constants

Add to `studio.constants.js`:

```js
/** Scroll past the page edge to move to the next / previous page */
export const SCROLL_PAGE_NAV = {
  EDGE_TOLERANCE: 2,           // px from the edge that counts as "at the edge"
  OVERSCROLL_THRESHOLD: 150,   // accumulated wheel delta (px) needed to flip
  ACCUMULATOR_RESET_MS: 300,   // idle time that resets the accumulator
  PAGE_CHANGE_COOLDOWN_MS: 600,
  TOUCH_SWIPE_THRESHOLD: 80,   // px of finger travel at the edge
};
```

## Implementation steps

1. Add `SCROLL_PAGE_NAV` to `constants/studio.constants.js` and export it from `constants/index.js`.
2. Create `hooks/useScrollPageNavigation.js` (wheel + touch handling, accumulator, cooldown, scroll restore) and export it from `hooks/index.js`.
3. In `StudioEditor.jsx`, call the hook next to `usePinchZoom`, using `editorRef`, `activePage`, `pages.length` and `onClickImage`.
4. Expose a "busy" flag from the area selector (drawing / white-out / pinching) and pass it as `enabled`.
5. Call the scroll-restore after image load (hook into the existing `onImageLoad` path or listen to the page image `load` event).
6. (Optional) Add the edge indicator component inside `.studio-editor`.
7. Tests: unit tests for the pure helpers (`isAtTop`, `isAtBottom`, delta normalization, accumulator logic) in `hooks/__tests__/`.

## Manual test checklist

- [ ] Author mode: scroll down to the end of a page, keep scrolling → next page, opened at top.
- [ ] Author mode: scroll up at the top → previous page, opened at bottom.
- [ ] Reader mode: same two checks.
- [ ] First page + scroll up / last page + scroll down → nothing happens.
- [ ] Reaching the bottom with a single normal scroll does **not** flip the page immediately.
- [ ] Trackpad fling does not skip more than one page.
- [ ] Zoomed in (page taller/wider than viewport) and zoomed out (page shorter than viewport) both work.
- [ ] Ctrl + wheel / pinch zoom does not change pages.
- [ ] Drawing an area in author mode while wheeling does not change pages.
- [ ] Mobile/tablet: one-finger swipe at the edge changes page; two-finger pinch still zooms.
- [ ] Thumbnails highlight and the page indicator in `ImageActions` update correctly.
- [ ] Reader audio / narration behaves the same as when using the Next button.
- [ ] Firefox (line-based `deltaMode`), Chrome, Safari.

## Open questions for review

1. Should the feature be **on by default** in both modes, or controlled by a toggle (e.g. in the "More actions" menu, saved to localStorage)? Authors drawing blocks might find it disruptive.
2. Should navigating with buttons/thumbnails also always reset scroll to the top (currently the scroll position is kept)? This would make behavior consistent.
3. Is the overscroll threshold approach OK, or do you prefer "flip as soon as the edge is reached" (simpler but easier to trigger by accident)?
4. Do we want the edge indicator in the first version or later?

## Implementation status (2026-12-05)

Implemented:

- `hooks/useScrollPageNavigation.js` — wheel + one-finger touch handling, overscroll accumulator, cooldown, scroll to top/bottom of the new page.
- `SCROLL_PAGE_NAV` constants and `STORAGE_KEYS.SCROLL_PAGE_NAV` in `constants/studio.constants.js`.
- Wired in `StudioEditor.jsx` (works in author and reader modes).
- **Toggle button** (answer to open question 1): "Scroll to change page" button next to the page navigation buttons in `ImageActions`, and a checked item in the phone ⋮ menu. On by default; the choice is saved in localStorage (`scroll_page_nav`).
- "Busy" detection without coupling to the area selector: wheel is ignored while a mouse button is held (drawing/resizing), touch is ignored inside elements with `touch-action: none` (Draw / white-out mode).
- Tests: `hooks/__tests__/useScrollPageNavigation.test.js`.

Not done (open questions 2 and 4): button/thumbnail navigation still keeps the scroll position, and there is no edge indicator yet.
