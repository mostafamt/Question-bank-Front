# Remove the "Add tab" feature: plan

**Date:** 2026-12-19
**Status:** Implemented (Option A), 2026-12-19
**Related:** `docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md` (the original custom tabs feature)

---

## 1. Goal

Remove the author-facing **"Add tab"** feature from the Studio, so authors can no
longer create new custom tabs for a book.

### Scope decision (please confirm)

| Option | What it removes | What still works |
|---|---|---|
| **A. Remove only "Add tab"** (recommended) | The "+" buttons, the mobile "Add tab" menu item, and the create path of the dialog, hook and API | Existing custom tabs still show in Studio and Reader. Authors can still rename, move, hide or delete them and add items to them through the "⋮" menu |
| **B. Remove the whole custom tabs feature** | Everything in A, plus the "⋮" menu, edit dialog, `useCustomTabs`, the API/mock layer and the custom columns | Only the built-in tabs remain. Custom tabs that already exist in the backend stop showing up |

The rest of this document describes **Option A**. Option B is outlined in §6.

---

## 2. Where "Add tab" lives today

There are three entry points. All of them call one callback, `onAddTab`, which is
created in `Studio.jsx`.

```
Studio.jsx
  onAddTab(position, onCreated)            → openModal("custom-tab", { bookId, position, onSaved })
     │
     └─ StudioLayout.jsx  (passes onAddTab down)
          ├─ BookColumn.jsx (desktop)      → "+ Add tab" button under the tab list
          ├─ BookColumn.jsx (tablet rail)  → "+" icon button at the end of the rail
          └─ StudioMobileTabBar.jsx (phone)→ "Add tab" item in the "More" menu

CustomTabModal.jsx (create mode)  → useCustomTabs().createTab → customTabs.api.createCustomTab
                                                                 → mock / POST
Studio: onSaved → useStudioColumns.openColumnWhenReady(side, key)  (opens the new tab)
```

Reader mode never gets `onAddTab`: `Studio.jsx:563` passes `undefined` when
`isReaderMode || !bookId`.

---

## 3. Changes (Option A)

### 3.1 Studio wiring

**`src/components/Studio/Studio.jsx`**
- Delete the `onAddTab` callback (lines ~415–432) and its JSDoc.
- Remove the `onAddTab={...}` prop passed to `StudioLayout` (line ~563).
- Remove `openColumnWhenReady` from the `useStudioColumns(...)` destructuring
  (line ~393). Nothing else uses it.
- Leave `customTabActions` as is. Editing still uses `openModal("custom-tab", { bookId, tab })`.

**`src/components/Studio/hooks/useStudioColumns.js`**
- Delete the `pendingColumn` state, `openColumnWhenReady` and their `useEffect`
  (lines ~380–399), and remove `openColumnWhenReady` from the returned object.
  They only exist to open a newly created tab.

**`src/components/Studio/components/StudioLayout.jsx`**
- Remove `onAddTab` from the destructured props (line ~38, plus its comment).
- Remove `onAddTab={onAddTab}` from `StudioMobileTabBar` (~141) and from both
  `BookColumn`s (~160 and ~177).

### 3.2 Desktop / tablet sidebar

**`src/components/Book/BookColumn/BookColumn.jsx`**
- Remove the `onAddTab` prop and its comment.
- Remove the `isSideFull` and `addTabTitle` calculations.
- Remove the rail "+" block (`{onAddTab && (<Tooltip>…<AddIcon/>…)}`, ~104–121).
- Remove the desktop "+ Add tab" block (~191–211).
- Remove the imports that are no longer used: `AddIcon` and `MAX_CUSTOM_TABS_PER_SIDE`.
  `useCustomTabsText` stays, because `isRtl` is still used for tooltip placement.
  Check whether `t` is still used. If it isn't, change the line to `const { isRtl } = ...`.

**`src/components/Book/BookColumn/bookColumn.module.scss`**
- Delete the `.add-tab` rule (~71–90) and the `.add-tab-rail` rule (~113–116).

### 3.3 Phone tab bar

**`src/components/Studio/components/StudioMobileTabBar.jsx`**
- Remove the `onAddTab` prop and its comment.
- Change `hasMore` to `tabs.length > VISIBLE_TABS + 1`. Today authors always
  get a "More" button because "Add tab" lives in it. After this change, "More"
  only appears when there are too many tabs for the bar, the same as in Reader.
- Delete `onClickAddTab` and the `{onAddTab && <MenuItem>…}` item.
- Remove the `AddIcon` import. Check whether `t` / `useCustomTabsText` are still
  used. If they aren't, remove them too.

### 3.4 Dialog: make it edit-only

**`src/components/Modal/CustomTabModal/CustomTabModal.jsx`**
- Make `tab` a required prop and drop the `position` and `onSaved` props. The
  only caller left is `customTabActions.onEdit`, which passes `{ bookId, tab }`.
- Remove `isEdit` and the create-only code:
  - `POSITION_OPTIONS`, the `position` field in the schema and default values,
    `defaultPosition`, `sideCount`, `isSideFull`, `selectedPosition` / `watch`, `sideFull`.
  - The "Panel" select (`{!isEdit && !position && …}`).
  - The "side full" helper text, and `sideFull` in the submit button's `disabled`.
  - The `createTab` branch in `onSubmit`. Always call `updateTab`.
- Keep the content type field shown as disabled, with the "cannot be changed"
  helper, so authors can still see the tab's type. Remove its `isEdit` conditions,
  because the field is now always disabled. (Another option is to show it as plain text.)
- Title and submit button: always `t("editTitle")` and `t("save")`.
- Update the file header comment: "Edit an author-defined custom tab".
- `Modal.jsx` needs no change, because the `"custom-tab"` modal name stays.

### 3.5 Hook / API / mock

**`src/hooks/useCustomTabs.js`**
- Remove `createMutation`, `createTab` and the `createCustomTab` import.
  Remove `createMutation.isPending` from `isSaving`.

**`src/services/customTabs.api.js`**
- Remove `createCustomTab` (it is the only user of the `tabAdded` toast).
- `MAX_CUSTOM_TABS_PER_SIDE` is no longer used by the UI. Stop re-exporting it,
  but keep it inside the mock if the mock's create is kept for tests (see below).

**`src/services/mocks/customTabs.mock.js`**
- `mockCreateCustomTab` is still useful for seeding tests (see §4). **Decision:**
  either keep it as a test helper, or seed the mock store directly with a
  `seedCustomTabsMock(tabs)` helper and delete `mockCreateCustomTab`.
  I recommend seeding directly.

### 3.6 Strings

**`src/utils/customTabs.i18n.js`**: remove these keys from both `en` and `ar`, because they were only used by "Add tab":
`addTab`, `sideFull`, `addTitle`, `add`, `panel`, `leftPanel`, `rightPanel`, `full`, `tabAdded`.
Update the header comment, which mentions the `"+" button`.
Keep `emptyAuthor` ("No items yet. Click + to add some."). That "+" is the
*items* button inside a tab, not the add-tab button.

> Before deleting each key, grep for `t("<key>")` / `tCustomTabs("<key>")` to
> confirm nothing else uses it.

---

## 4. Tests to update

| File | Change |
|---|---|
| `src/components/Modal/CustomTabModal/CustomTabModal.test.js` | Delete "creates a tab in the clicked sidebar and closes" and "asks for the panel when opened without a position (phone)". Change "requires an English label", "rejects a label already used" and the Arabic test to render in edit mode with a seeded `tab` |
| `src/hooks/useCustomTabs.test.js` | Delete "creates tabs and splits them by sidebar" and "createTab resolves to null…". Seed tabs through the mock instead of `createTab` in "moveTab…" and "updateTab and deleteTab…". Add a small left/right split test that uses seeded data |
| `src/services/customTabs.api.test.js` | Delete or rewrite the `createCustomTab` tests (max per side, duplicate label, blank label, per-book isolation). Seed data for the get/update/reorder/delete tests |
| `src/utils/customTabs.i18n.test.js` | `translateCustomTabs("fr", "addTab")` uses a removed key. Switch it to an existing key, e.g. `"editTitle"` → `"Edit Tab"` |
| `src/components/Book/CustomTabMenu/CustomTabMenu.test.js`, `src/components/Studio/columns/custom.columns.test.js`, `src/utils/tabFiltering.customTabs.test.js` | Should not need changes. Run them to confirm |

---

## 5. Verification

1. `grep -rn "onAddTab\|openColumnWhenReady\|createTab\|createCustomTab\|add-tab\|\"addTab\"" src` returns nothing, apart from any test seeding helper you decide to keep.
2. `CI=true npm test` passes.
3. `npm run build` passes with no new "unused variable" warnings.
4. Manual check in Studio (author, with a `bookId`):
   - Desktop: no "+ Add tab" button under the left or right tab lists.
   - Tablet width: no "+" at the end of either icon rail.
   - Phone width: the "More" menu has no "Add tab" item, and "More" only appears when there are more than 5 tabs.
   - Existing custom tab → "⋮" → Rename / change icon: the dialog opens with the "Edit Tab" title, has no Panel field, and saving works.
   - Move up/down, Hide in Reader and Delete still work.
   - Adding items inside a custom tab still works.
5. Reader mode: existing custom tabs (visible in Reader) still render.

---

## 6. Option B outline (remove all custom tabs), if chosen instead

Do everything in §3, then also:
- Delete `CustomTabModal/`, `Book/CustomTabMenu/`, `hooks/useCustomTabs.js`,
  `services/customTabs.api.js`, `services/mocks/customTabs.mock.js`,
  `utils/customTabs.i18n.js`, `Studio/columns/custom.columns.js` and their tests.
- `Modal.jsx`: remove the `CustomTabModal` import and the `"custom-tab"` case.
- `Studio.jsx`: remove `useCustomTabs`, `customTabActions` and the `customTabs` arg.
- `useStudioColumns.js`, `columns/index.js`, `columns/reader.columns.js`,
  `layouts/BookTabsLayout/BookTabsLayout.jsx`: remove `customTabs` params and
  the `buildCustomTabColumn` branches.
- `utils/tabFiltering.js`: drop the `customTabs` argument of `getTabsForSidebar`
  and `toCustomTabConfig`, and delete `tabFiltering.customTabs.test.js`.
- `components/Tabs/List/List.jsx`: remove the `fetchItems`/`isCustomTab` path and
  `useCustomTabsText` (move any strings it still needs elsewhere).
- `BookColumn.jsx`, `StudioMobileTabBar.jsx`, `PanelSheet.jsx`, `BookColumnHeader.jsx`:
  remove the `CustomTabMenu` / `customTabActions` usage and comments.
- `utils/book-icons.js`: remove `CUSTOM_TAB_ICONS`, `DEFAULT_CUSTOM_TAB_ICON`
  and the custom icon fallback in `getColumnIcon`.
- Backend: tell the API owner, because existing custom tab data becomes orphaned.

---

## 7. Decisions taken

1. Option A.
2. `mockCreateCustomTab` was replaced by a `seedCustomTabsMock(bookId, tabs)` test/dev helper.
3. Content type stays a disabled select with the "cannot be changed" helper.
4. Frontend-only. The backend `POST /books/:bookId/custom-tabs` endpoint was left alone.

## 8. Open questions (original)

1. Option A or Option B?
2. Should the mock's create function be kept as a test helper, or replaced by a seeding helper (§3.5)?
3. In the edit dialog, should the content type stay as a disabled select, or become plain text?
4. Does the backend `POST` endpoint for custom tabs need to be removed or locked too, or is this change frontend-only?
