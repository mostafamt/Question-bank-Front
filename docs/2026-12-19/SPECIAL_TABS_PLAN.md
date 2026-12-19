# Special Tabs (from the chapter API): plan

**Date:** 2026-12-19
**Status:** Implemented, 2026-12-19 (left sidebar, Studio + Reader). See §9 for how it differs from the plan
**Related:** `docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md` (the book-level custom tabs, a separate feature)

---

## 1. Goal

Show a chapter's **special tabs**, which the backend defines, inside **one** sidebar tab.
That tab has a **drawer** that lists the special tabs by name. Picking a name shows
that special tab's content.

```
┌─ Special Tabs ────────────── ⋯ ✕ ┐        ┌─ Special Tabs ────────────── ⋯ ✕ ┐
│ ☰  Guiding Question            ▾ │  ☰ →   │┌──────────────────┐              │
│──────────────────────────────────│        ││ Guiding Question ✓│             │
│ (description)                    │        ││ Engaging Intro…   │             │
│                                  │        ││ Nature of Science │             │
│ blocks…                          │        │└──────────────────┘              │
└──────────────────────────────────┘        └──────────────────────────────────┘
```

---

## 2. What the backend returns

`GET /api/chapters/:chapterId` returns the whole chapter document
(`title`, `language`, `bookId`, `recalls`, `toc`, …), including a `specialTabs` array.
I checked the live API (`REACT_APP_REMOTE_URL`) on 2026-12-19:

- 56 chapters across 9 books were checked. 54 had `specialTabs: []`.
- Chapters `6b2039e8b8ae250008b69b57` ("test", book `6b181875dfd24a00077bd07e`, Chemistry grade 10) and `6b181876dfd24a00077bd080` (same book) have:

```json
"specialTabs": [
  { "id": "6b2038d3672b5c00088b7b07", "name": "Guiding Question",      "description": "", "blocks": [] },
  { "id": "6b2038d3672b5c00088b7b08", "name": "Engaging Introduction", "description": "", "blocks": [] },
  { "id": "6b2038d3672b5c00088b7b09", "name": "Nature of Science",     "description": "", "blocks": [] }
]
```

Notes:
- `name` is a plain string, not `{ en, ar }`. `getTabLabel()` already accepts plain strings.
- `blocks` is empty everywhere, so the **block shape is unknown**. See §8, question 1.
- The two chapters share the same special tab `id`s, so these look like book-level
  definitions that are copied onto each chapter.
- The app has no `getChapter(chapterId)` call today. Only `/chapters?bookId=`,
  `/chapters/:id/languages`, `/chapters/:id/toc` and so on exist.

---

## 3. Design

| Topic | Decision (proposed) |
|---|---|
| Where | One new built-in tab, `special-tabs`, registered in `src/config/tabs.config.json` like the other tabs |
| Label | `{ en: "Special Tabs", ar: "تبويبات خاصة" }` (name to be confirmed) |
| Side / modes | Left sidebar, `["reader", "studio"]` (to be confirmed) |
| Visibility | Hidden when the chapter has no special tabs, so 54 of 56 chapters show nothing new |
| Inside the tab | A header row with a ☰ button and the selected special tab's name. ☰ opens a drawer listing all names, with the current one checked. Picking a name closes the drawer and shows that tab |
| Default selection | The first special tab |
| Content | Name as heading, `description` (if any), then `blocks` (§5.4). An empty state if there are no blocks |
| Editing | Read-only for now. The data comes from the backend, and no write endpoint is known |
| Data | react-query, key `["chapter", chapterId]`, one request per chapter, shared between the column builder and the panel |

**Why the drawer sits inside the panel:** the panel can already be a drawer itself.
`PanelSheet` is a side drawer on tablets and a bottom sheet on phones. So the
special-tabs drawer is placed inside the panel's own box (`position: absolute`,
`disablePortal`) rather than at the page edge. That way it works the same in the
desktop column, the tablet rail drawer and the phone bottom sheet.

---

## 4. Data flow

```
GET /chapters/:chapterId
  └─ api/bookapi.js  getChapter(chapterId)
       └─ hooks/useChapterSpecialTabs(chapterId)        react-query ["chapter", chapterId]
            │   → { specialTabs, isLoading }
            ├─ Studio.jsx ──► useStudioColumns({ …, specialTabs }) ──► columns/index.js
            └─ pages/Book/Book.jsx ──► BookTabsLayout ──► columns/reader.columns.js
                                                   │
                       getTabsForSidebar(side, mode, customTabs, { hasSpecialTabs })
                                                   │
                       case "special-tabs" → <SpecialTabsPanel specialTabs=… />
```

---

## 5. Implementation steps

### 5.1 API

**`src/api/bookapi.js`**: add

```js
export const getChapter = async (chapterId) => {
  const res = await axios.get(`/chapters/${chapterId}`);
  return res.data;
};
```

(It uses the default `instance`, the same as `getChapters` and `getChapterLanguages`.)

### 5.2 Hook

**New `src/hooks/useChapterSpecialTabs.js`**

```js
export const chapterQueryKey = (chapterId) => ["chapter", chapterId];

const useChapterSpecialTabs = (chapterId) => {
  const { data, isLoading } = useQuery({
    queryKey: chapterQueryKey(chapterId),
    queryFn: () => getChapter(chapterId),
    enabled: Boolean(chapterId),
    select: (chapter) => normalizeSpecialTabs(chapter?.specialTabs),
  });
  return { specialTabs: data || EMPTY, isLoading };
};
```

- `normalizeSpecialTabs` (in `src/utils/specialTabs.js`) does four things:
  - It drops entries that have no `id` or `name`.
  - It trims names.
  - It defaults `description` to `""` and `blocks` to `[]`.
  - It keeps the backend's order.
- The hook returns a stable `EMPTY` array, so `useStudioColumns` memoization doesn't rebuild the columns on every render. `useCustomTabs` does the same (`NO_CUSTOM_TABS`).
- A failed request leaves `specialTabs` empty, so the tab simply doesn't show. There is no extra toast.

### 5.3 Tab registration and filtering

**`src/config/tabs.config.json`**: add to `tabs.left`

```json
{
  "id": "special-tabs",
  "label": { "en": "Special Tabs", "ar": "تبويبات خاصة" },
  "modes": ["reader", "studio"],
  "position": "left",
  "order": 7,
  "component": "SpecialTabsPanel",
  "enabled": true,
  "requiresSpecialTabs": true
}
```

**`src/utils/tabFiltering.js`**
- Give `getTabsForSidebar` an options argument:
  `getTabsForSidebar(position, mode, customTabs = [], { hasSpecialTabs = false } = {})`.
  Drop tabs with `requiresSpecialTabs` when `hasSpecialTabs` is false.
- Existing callers (`getTabCounts`, `getTabIds`) keep working, because the default is "hidden".

**`src/utils/book-icons.js`**: map `special-tabs` to an icon, e.g. `AutoAwesomeMosaic` or `Tab`.

### 5.4 Panel component

**New `src/components/SpecialTabs/SpecialTabsPanel.jsx`** (+ `specialTabsPanel.module.scss`)

Props: `specialTabs`, `chapterId`, `reader`, `changePageById`, `navigateToBlock`.

- State: `selectedId` (defaults to the first tab, and resets when the selected id is no longer in the list) and `drawerOpen`.
- Header: an `IconButton` (☰, `aria-label="Choose special tab"`, `aria-expanded`), then the selected name. The whole header row can also open the drawer.
- Drawer: an MUI `Drawer` with `variant="temporary"` and `anchor="left"`. `MUI` flips the anchor in RTL. `ModalProps={{ container: panelRef.current, disablePortal: true }}` keeps it inside the panel, with `sx` setting `position: absolute`. It holds a `List` of `ListItemButton`s, each showing a name, with `selected` set on the current one. Picking one sets `selectedId` and closes the drawer.
- Body: the name (`Typography h6`), the description (plain text, or `QuillContent`/HTML if the backend sends rich text; see §8), then the blocks:
  - **Until the block shape is known:** if `blocks` is empty, show `t("noBlocks")`. Otherwise render one row per block, using `block.title || block.name || block.type`. If the row has `pageId`/`blockId`, clicking it calls `navigateToBlock(pageId, blockId)`, the same way the other tabs jump to a block.
  - Once the backend confirms the shape, swap in the real renderer. That might reuse `List`'s item cards or the play-object flow.
- A single special tab still shows the header. The drawer then lists one item, so the layout stays the same.

**Strings:** new `src/utils/specialTabs.i18n.js`, following the pattern of `customTabs.i18n.js`
(`useSpecialTabsText()` reads `language` from the store). Keys: `chooseTab`, `noBlocks`,
`noDescription`. English and Arabic.

### 5.5 Wire into Studio

**`src/components/Studio/Studio.jsx`**
- `const { specialTabs } = useChapterSpecialTabs(chapterId);`
- Pass `specialTabs` to `useStudioColumns(...)`.

**`src/components/Studio/hooks/useStudioColumns.js`**
- Accept `specialTabs = NO_SPECIAL_TABS`, forward it to `buildLeftColumns` / `buildRightColumns`, and add it to the memo dependencies wherever `customTabs` is listed.

**`src/components/Studio/columns/index.js`**
- `getTabsForSidebar("left", "studio", customTabs, { hasSpecialTabs: specialTabs.length > 0 })`, and the same for the right side.
- Add a `case "special-tabs":` that returns
  `{ id, label, component: <SpecialTabsPanel key={chapterId} specialTabs={specialTabs} chapterId={chapterId} changePageById={changePageById} navigateToBlock={navigateToBlock} /> }`.

Desktop (`BookColumn`), tablet rail (`PanelSheet`) and phone (`StudioMobileTabBar`) all render
`column.component`, so they need no changes.

### 5.6 Wire into Reader

**`src/pages/Book/Book.jsx`**
- `const { specialTabs } = useChapterSpecialTabs(chapterId);` and pass it to `BookTabsLayout`.
  Check how `customTabs` reaches `BookTabsLayout` today and follow the same path.

**`src/layouts/BookTabsLayout/BookTabsLayout.jsx`**
- Accept `specialTabs` and forward it to `buildReaderLeftColumns` / `buildReaderRightColumns`.

**`src/components/Studio/columns/reader.columns.js`**
- Same as 5.5: pass `hasSpecialTabs`, and add `case "special-tabs"` with `reader`.

---

## 6. Tests

| File | Covers |
|---|---|
| `src/utils/specialTabs.test.js` | `normalizeSpecialTabs`: drops invalid entries, defaults the fields, keeps the order, handles `undefined` |
| `src/hooks/useChapterSpecialTabs.test.js` | Mocks `getChapter`. Returns the tabs, returns a stable empty array without a `chapterId` or on error, makes one request per chapter |
| `src/utils/tabFiltering.test.js` (add to the existing tests) | `special-tabs` is hidden by default and shown with `{ hasSpecialTabs: true }`. Mode filtering still applies |
| `src/components/SpecialTabs/SpecialTabsPanel.test.js` | Shows the first tab by default. ☰ opens the drawer with all names. Picking one shows its name and description and closes the drawer. Empty blocks show the empty state. Arabic strings work. A block with `pageId`/`blockId` calls `navigateToBlock` |
| `src/components/Studio/columns/*.test.js` | The Studio and Reader builders include the column only when `specialTabs` isn't empty |

---

## 7. Manual verification

Use chapter `6b2039e8b8ae250008b69b57` (book `6b181875dfd24a00077bd07e`, 3 special tabs), e.g.
`/book/6b181875dfd24a00077bd07e/chapter/6b2039e8b8ae250008b69b57` and
`/read/book/6b181875dfd24a00077bd07e/chapter/6b2039e8b8ae250008b69b57`, plus any chapter without special tabs.

1. Studio desktop: a "Special Tabs" entry appears in the left list. It opens with "Guiding Question" selected. ☰ lists all 3, and switching works.
2. Studio tablet (rail + drawer) and phone (bottom sheet): the inner drawer opens inside the panel, not over the whole page, and closes after a pick.
3. Reader (`/read/book/:bookId/chapter/:chapterId`): same behaviour.
4. A chapter without special tabs: no "Special Tabs" entry in Studio or Reader.
5. Switching chapters resets the selection, because `key={chapterId}` remounts the panel.
6. Arabic UI: the label and strings are in Arabic, and the drawer opens from the correct side in RTL.
7. Network: one `GET /chapters/:id` per chapter, cached when you reopen the tab.

---

## 8. Open questions

1. **Block shape.** `blocks` is empty in all the data I found. What does a block look like? It could be object ids (like `recalls`), `{ pageId, blockId }` references, or full objects. Should clicking a block jump to it on the page, play it, or both? This decides the body renderer in §5.4.
2. **Placement.** Left or right sidebar? Studio and Reader, or Reader only?
3. **Tab label.** Is "Special Tabs" / "تبويبات خاصة" the right name, or should it be something else?
4. **Translations.** `name` and `description` are plain strings. Will the backend send `{ en, ar }` or per-language values later? (`getTabLabel` already handles both.)
5. **Description format.** Plain text or HTML (Quill)?
6. **Editing.** Should authors manage special tabs or their blocks in Studio later? If yes, what is the write endpoint? This plan is read-only.
7. **Relation to custom tabs.** The book-level custom tabs (localStorage mock, no "Add tab" any more) overlap with this. Should special tabs replace them eventually?

---

## 9. Implementation notes (2026-12-19)

- **Placement confirmed:** left sidebar, `["reader", "studio"]`, `order: 7`. Label "Special Tabs" / "تبويبات خاصة".
- **Reader wiring is simpler than §5.6.** `/read/…` and `/reader/…` both render `ScanAndUpload` → `Studio` with `isReaderMode`, so `useStudioColumns` → `buildReaderLeftColumns` covers Reader. `pages/Book/Book.jsx` / `BookTabsLayout` is no longer routed, so it wasn't changed.
- **Only the left builders** (`buildLeftColumns`, `buildReaderLeftColumns`) receive `specialTabs`. The right builders keep the default "hidden".
- **The drawer mounts into the panel root** (`container={rootEl}`), not with `disablePortal`. With `disablePortal`, MUI's modal aria-hid the whole app, including the drawer. Now only the panel's header and body are hidden while the drawer is open.
- **Blocks:** rendered with a generic label (`getSpecialTabBlockLabel`). A row is clickable (`navigateToBlock`) only when the block has `pageId` and `blockId`. Swap in the real renderer once the block shape is known (§8, question 1).
- **Files:** `api/bookapi.js` (`getChapter`), `hooks/useChapterSpecialTabs.js`, `utils/specialTabs.js`, `utils/specialTabs.i18n.js`, `components/SpecialTabs/SpecialTabsPanel.jsx` (+ scss), `config/tabs.config.json`, `utils/tabFiltering.js`, `utils/book-icons.js`, `Studio.jsx`, `useStudioColumns.js`, `columns/index.js`, `columns/reader.columns.js`.
- **Tests:** `utils/specialTabs.test.js` (normalizer, labels, filtering, strings), `hooks/useChapterSpecialTabs.test.js`, `components/SpecialTabs/SpecialTabsPanel.test.js`. There are no column-builder tests: `columns/index.js` pulls in the whole Studio component tree. The filtering test covers whether the tab appears.
