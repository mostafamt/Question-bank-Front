# Play Page Blocks Inside Their Rectangle — Plan

**Date:** 2026-12-05
**Status:** Draft for review
**Mode:** Reader (author mode later, see "Out of scope")

## Goal

When a reader clicks a block on the page, its content plays **inside the block's own rectangle** on the page, instead of opening a modal. When the rectangle is too small for that content type, fall back to the current modal / full screen.

## Current behavior

| Piece | Location | What it does today |
|---|---|---|
| Click target | `StudioAreaSelector/renderers/ReaderModeRenderer.jsx` | One transparent `<button>` per block (positioned in px), `onClick → onPlayBlock(area, areaProps)` |
| Routing | `hooks/usePlayBlock.js` | Object id → `PLAY_OBJECT` modal (iframe), `video` → `VIDEO_PLAYER`, `audio` → `AUDIO_PLAYER`, otherwise `QUILL` (text / image) |
| Object detection | `services/modal.service.js` → `determineModalForArea` | `isObjectId(areaProps.text)` |
| Context menu "Play" | `StudioAreaSelector/hooks/useBlockContextMenu.js` | Also calls `onPlayBlock` |
| Existing inline players | `DeepBlockContent/` (`DeepBlockAudio`, `DeepBlockVideo`, `DeepBlockImage`, `DeepBlockObject`) | Already paint content inside a block rectangle for deep blocks, with an `interactive` mode (controls, YouTube/Vimeo embeds) |
| Block positions | `services/coordinate.service.js` → `processPageAreas` | px positions recalculated on image load / zoom / resize |
| Reader audio | `hooks/useReaderAudioEngine.js` (narration + music) | Page narration / background music |

## Behavior per type

| Type | Inline? | Minimum on-screen size | Inline UI |
|---|---|---|---|
| **Audio** | Always | none | Compact player filling the rectangle: play/pause icon + thin progress bar (+ time if wide enough). Even a 32px-high block works. |
| **Image** | Always | none | Image `object-fit: contain` on white background inside the rectangle; small "expand" button opens the existing modal. |
| **Video** | If big enough | ~200 × 110 px | `<video controls>` or YouTube/Vimeo embed (reuse `DeepBlockVideo` interactive mode) with `object-fit: contain`. Native fullscreen covers small cases. |
| **Interactive object** | If big enough | ~250 × 180 px (was 400 × 300; lowered 2026-12-05 so hotspot images play in place) | Object `iframe` sized to the rectangle (no CSS scaling — tiny text / touch targets). |
| **Text** | No (unchanged) | — | Keeps the Quill modal; the text is already printed on the page. |

Below the minimum → current modal (unchanged path). The size check uses the rectangle's **current on-screen px** size, so zooming in can unlock inline play.

All thresholds go into constants (see below) so they can be tuned after testing.

## Design

### 1. Playback state — `useInlinePlayback` hook

New hook `src/components/Studio/hooks/useInlinePlayback.js`, used in `Studio.jsx` (reader mode only).

```js
const {
  activeBlockId,      // blockId playing inline, or null
  playInline,         // (area, areaProps) => boolean  (false → caller opens modal)
  stopInline,         // () => void
} = useInlinePlayback({ activePageIndex, enabled: isReaderMode });
```

- Only **one block plays at a time**: starting another block stops the current one.
- Stops automatically on **page change** (`activePageIndex` changes) and when the page's blocks reload.
- Stops on **Esc** (keydown listener while something is playing).
- When inline playback starts, **pause reader narration / music** (`useReaderAudioEngine`); don't auto-resume.
- When narration starts while a block plays, stop the inline block (subscribe to the engine's playing state).

### 2. Deciding inline vs modal — `getInlinePlayMode(areaProps, area)`

Pure function in `src/components/Studio/services/inlinePlayback.service.js`:

```js
// returns "audio" | "image" | "video" | "object" | null (null → modal)
getInlinePlayMode(areaProps, { width, height })
```

- Uses `determineModalForArea` first (object id wins, same as today).
- Then `typeOfLabel` for video / audio / image; text → `null`.
- Returns `null` when content is missing (no URL / id) or the rectangle is below the type's minimum.

### 3. Routing — `usePlayBlock`

`onPlayBlock(area, areaProps)` becomes:

1. `if (playInline(area, areaProps)) return;`
2. otherwise the existing modal logic (unchanged).

The context-menu "Play" and narration/list navigation keep calling `onPlayBlock`, so they get inline playback for free. Add a context-menu item **"Open in full screen"** that always uses the modal.

### 4. Rendering — `InlineBlockPlayer`

New component `src/components/Studio/StudioAreaSelector/shared/InlineBlockPlayer.jsx`, rendered by `ReaderModeRenderer` **in place of** the transparent button for the active block (same `getBlockStyle(area, idx)` position, so it follows zoom/resize automatically).

- Switches on the play mode and reuses the deep-block players in interactive mode:
  - audio → new compact `InlineAudioPlayer` (the native `<audio controls>` needs ~250px width, too wide for small blocks)
  - image → `DeepBlockImage`
  - video → `DeepBlockVideo interactive`
  - object → fetch with `getObject(id)` (same query key as `PlayObjectModal2` so it's cached) and render the `iframe`
- Small toolbar in the corner (only shown when the rectangle is big enough, otherwise on hover/focus):
  - **Close** (×) → `stopInline()`, the button comes back
  - **Expand** → `stopInline()` + open the existing modal for that block
- White background so the printed content under the block is covered while playing; closing reveals it again.
- Autoplay on open for audio / video (the click is a user gesture, so browsers allow it).

### 5. Stability (no reloads while playing)

- Key the player by `blockId`, not by index or coordinates. `processPageAreas` recreates area objects on every zoom/resize; the player must only get new style props, never remount (otherwise iframes / videos restart).
- Position comes from `getBlockStyle` → only `top/left/width/height` change.

### 6. Pointer events and other features

- While playing, clicks inside the rectangle go to the player (no `onPlayBlock`).
- Long-press / right-click context menu (`useBlockContextMenu`) is skipped for the active block so it doesn't hijack video/iframe controls.
- **Scroll-to-change-page** (`useScrollPageNavigation`): wheel inside an `iframe` doesn't reach the scroller; for players with their own scroll, `hasNestedScroll` already handles it. Add: ignore page-change while a video/object is playing *and* the pointer is over it.
- **Pinch zoom** (`usePinchZoom`): unchanged; the player just follows the new size.
- **Blocks with invalid coordinates** are hidden in reader mode → never play inline (only from lists, via modal).
- **Highlight** (`highlightedBlockId`): an inline player keeps the highlight outline.

### 7. Accessibility

- Move focus into the player when it opens, back to the block button when it closes.
- Esc closes; the close / expand buttons have `aria-label`s.
- The block button gets `aria-expanded` while its player is open.

### 8. Constants

Add to `constants/studio.constants.js`:

```js
/** Play blocks inside their rectangle on the page (reader mode) */
export const INLINE_PLAYBACK = {
  /** Minimum on-screen size (px) to play inline; smaller → modal */
  MIN_SIZE: {
    video: { width: 200, height: 110 },
    object: { width: 250, height: 180 },
  },
  /** Rectangle width (px) below which the toolbar only shows on hover/focus */
  TOOLBAR_MIN_WIDTH: 120,
};
```

## Implementation phases

Each phase is shippable on its own.

1. **Foundation + audio**
   - `INLINE_PLAYBACK` constants, `getInlinePlayMode` (audio only), `useInlinePlayback`, `InlineBlockPlayer`, `InlineAudioPlayer`.
   - Routing in `usePlayBlock`, rendering in `ReaderModeRenderer`, Esc / page change / narration interplay.
2. **Images** — enable `image`, expand → existing modal.
3. **Video** — enable `video` with the size threshold, YouTube/Vimeo embeds, stable keys.
4. **Interactive objects** — enable `object` with the size threshold, cached `getObject` query, context-menu "Open in full screen".
5. **Polish** — focus management, toolbar visibility, phone testing and threshold tuning.

## Tests

- Unit: `getInlinePlayMode` (each type, missing content, below/above thresholds, object id wins).
- Unit: `useInlinePlayback` (one at a time, stop on page change, stop on Esc, pauses narration).
- Component: `ReaderModeRenderer` renders the player for the active block and the button for others; player not remounted when the area's position changes.
- `usePlayBlock`: falls back to the modal when `playInline` returns false.

## Manual test checklist

- [ ] Audio block of any size plays inline; clicking another block stops it.
- [ ] Image block shows inline; expand opens the modal.
- [ ] Large video block plays inline; small video block opens the modal; zoom in → same small block plays inline.
- [ ] YouTube/Vimeo video plays inline.
- [ ] Large object block plays inline; small one opens the modal.
- [ ] Zoom / pinch / window resize while playing: player follows the block, does not restart.
- [ ] Page change (buttons, thumbnails, scroll-to-change-page) stops playback.
- [ ] Narration starting stops the inline block; playing a block pauses narration.
- [ ] Esc closes; focus returns to the block.
- [ ] Context menu "Open in full screen" still opens the modal.
- [ ] Phones: small blocks fall back to the modal; nothing overflows the page.
- [ ] Text blocks still open the Quill modal.

## Out of scope (possible follow-ups)

- **Author mode** inline preview.
- **Per-block author setting** "play inline / play in popup" (needs a new block field in the API).
- Inline text for translations / narration highlighting.

## Open questions for review

1. Are the minimum sizes OK as a start (video 200 × 110, object 400 × 300 on screen)?
2. Should audio keep playing when the reader scrolls the block out of view, or stop?
3. Should inline video/audio **autoplay** on click (recommended), or show a player waiting for a second click?
4. Should the "Open in full screen" option also be a visible button on every inline player, or only in the context menu? (Plan: both.)

## Implementation status (2026-12-05)

All five phases are implemented (reader mode):

- `constants/studio.constants.js` — `INLINE_PLAYBACK` (min sizes, toolbar / audio-time widths).
- `services/inlinePlayback.service.js` — `getInlineContent`, `getInlinePlayMode`.
- `hooks/useInlinePlayback.js` + `context/InlinePlaybackContext.js` — one block at a time, stop on page change / Esc, pauses narration & music, stops when either is started again.
- `hooks/usePlayBlock.js` — `onPlayBlock` tries inline first; the old modal routing is `playInModal` (used by "Open in full screen").
- `StudioAreaSelector/shared/InlineBlockPlayer.jsx` (+ `InlineAudioPlayer.jsx`, `inlineBlockPlayer.module.scss`) — rendered by `ReaderModeRenderer` in place of the active block's button.
- Context menu: "Open in full screen" for blocks that play inline; no custom menu on the block that is playing (keeps the browser's video menu).
- Scroll-to-change-page ignores wheel / swipes over a playing block (`[data-inline-player]`).

Answers used for the open questions: sizes as proposed; audio keeps playing when scrolled out of view; audio / video autoplay on click; full screen is both a player button and a context-menu item.

Tests: `services/__tests__/inlinePlayback.test.js`, `hooks/__tests__/useInlinePlayback.test.js`, `hooks/__tests__/usePlayBlock.test.js`, `StudioAreaSelector/renderers/__tests__/ReaderModeRenderer.test.js`, `blockActions.test.js`.

### Follow-up: text blocks and the Quill modal (2026-12-05)

- **Read-only Quill modal for readers:** `QuillModal` takes `readOnly` (no toolbar, not editable, titled with the block's label instead of "Edit Text"). Passed by `usePlayBlock` and `StudyBook`; author paths stay editable.
- **Text inline:** `INLINE_MODES.TEXT` for `typeOfLabel: "text"` with non-empty HTML, minimum 120 × 40 px (`INLINE_PLAYBACK.MIN_SIZE.text`). Rendered sanitized (`sanitizeHtml`), `dir="auto"`, scrolls when longer than the box; toolbar shows on hover/focus. "Open in full screen" opens the read-only Quill modal.
