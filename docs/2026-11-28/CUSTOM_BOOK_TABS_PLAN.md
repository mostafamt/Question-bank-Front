# Custom Book Tabs ("+" Add Tab) — Plan

**Date:** 2026-11-28
**Pages:** Studio / Book Author (`/book-author/...`, `/book/...`) and Reader (`/read/...`)
**Status:** All phases (0–6) implemented against the localStorage mock. Also added: scroll arrows and fades on the collapsed tab list. Decided: tabs are per **book**; **both** sidebars get a `+`. Next step: point the service at the real endpoints when the backend is ready (`REACT_APP_CUSTOM_TABS_MOCK=false`). Other open questions in §8 are still open.

---

## 1. Goal

Let an **author** add extra tabs to the sidebar tabs for **one specific book**, next to the built-in ones (Recalls, Snap Learning, Glossary, and so on).

- In the collapsed sidebar (the vertical list of tab buttons), a **`+` button** sits at the **bottom of the list**.
- Clicking it opens an **"Add tab" dialog**: the author enters a label (EN / AR), picks an icon and a content type, and saves.
- The new tab appears in that sidebar for every chapter of the book, in Studio and (optionally) in the Reader.
- Authors can **rename, reorder, hide and delete** their custom tabs. Built-in tabs cannot be deleted.

Out of scope for v1: per-chapter tabs, per-user tabs, and custom tabs with a new component type (they reuse existing tab components; see §4.3).

---

## 2. Current State

### 2.1 Where tabs come from
- **Static config:** `src/config/tabs.config.json` holds `tabs.left[]` and `tabs.right[]`, each with `id`, `label {en, ar}`, `modes`, `position`, `order`, `component`, `enabled`.
- **Filtering:** `getTabsForSidebar(position, mode)` in `src/utils/tabFiltering.js` filters the config by `enabled` and `modes`, then sorts by `order`.
- **Column builders:**
  - Studio: `buildLeftColumns` / `buildRightColumns` (`src/components/Studio/columns/index.js`)
  - Reader: `buildReaderLeftColumns` / `buildReaderRightColumns` (`src/components/Studio/columns/reader.columns.js`)
  - Each builder runs a `switch (config.id)` that maps a tab id to `{ id, label, component }`. **An unknown id logs a warning and is dropped**, so today a tab cannot be added without changing code.
- **Hooks / layouts:**
  - Studio: `useStudioColumns` → `StudioLayout` → `BookColumn` (desktop columns + tablet icon rail) or `StudioMobileTabBar` (phone).
  - Reader (`Book` page): `BookTabsLayout` → `BookColumn2`.
- **Icons:** `getColumnIcon(id)` in `src/utils/book-icons.js` uses a hard-coded id → MUI icon map, with `ContentCopyIcon` as the fallback.

### 2.2 Where tab content comes from
- `List` (`src/components/Tabs/List/List.jsx`) is the generic tab body:
  - Read: `GET  /chapters/:chapterId/:tabName` (`getTabObjects`)
  - Save: `POST /chapters/:chapterId/:tabName` (`updateTabObjects`)
  - Items are added through `openModal("tabs", { source: tab.name, ... })`, which picks objects from the chapter.
  - `tab` is `{ label, name }` from `LEFT_TAB_NAMES` / `RIGHT_TAB_NAMES`.
- Enriching Content uses its own endpoints (`/chapters/:id/enriching-contents`) and supports text, link, file and object items.

### 2.3 Collapsed tabs list UI
- `BookColumn.jsx` (Studio desktop) renders `<div className={styles.tabs}>` with one vertical button per column when no tab is open. **The `+` button goes here.**
- `BookColumn2.jsx` (Reader) renders `.closed` with the same kind of buttons. Readers do not get a `+` button.

---

## 3. UX

```
 Collapsed left sidebar (Studio)
 ┌──┐
 │ T│  Thumbnails
 │ R│  Recalls
 │ S│  Snap Learning
 │ E│  Enriching Content
 │ ★│  My Custom Tab        ← custom tab (same look; small dot/badge optional)
 │──│
 │ +│  Add tab              ← new, only for authors, bottom of the list
 └──┘
```

### 3.1 "Add tab" dialog (`AddCustomTabModal`, opened through the global modal system)
| Field | Control | Rules |
|---|---|---|
| Label (English) | TextField | required, 1–40 chars, unique within the book |
| Label (Arabic) | TextField | optional, falls back to the English label |
| Icon | Icon picker (grid of about 12 curated MUI icons) | default `BookmarkIcon` |
| Content type | Select | `objects` (like Recalls) or `mixed` (like Enriching Content: text, links, files, objects) |
| Sidebar | Hidden; taken from the `+` that was clicked (`left` / `right`) | |
| Visible in Reader | Switch | default **on** |

Validation uses `react-hook-form` + Yup, like the rest of the app. Save → toast → the tab appears at the bottom of the list and **opens right away**.

### 3.2 Managing custom tabs
- When a custom tab is open, its `BookColumnHeader` shows a `⋮` menu with **Rename / Change icon**, **Move up / Move down**, **Hide in Reader**, and **Delete**.
- Delete asks for confirmation through an in-app MUI `Dialog` (not `window.confirm`). The message warns that the tab's content in **all chapters** will be removed.
- Reordering applies only within custom tabs; they always come after the built-in tabs (v1).

### 3.3 Responsive
- **Tablet rail** (`BookColumn` with `responsive && !isDesktop`): add a `+` `IconButton` at the end of the rail.
- **Phone** (`StudioMobileTabBar`): add an "Add tab" item at the end of the tab bar or its overflow menu.

---

## 4. Data Model & API Contract (proposed; to agree with the backend)

### 4.1 Custom tab definition (book level)
```jsonc
{
  "_id": "6650f…",            // server id
  "bookId": "…",
  "key": "custom-6650f…",     // stable id used as the column id; prefix avoids clashes with built-ins
  "label": { "en": "Vocabulary Drills", "ar": "تدريبات المفردات" },
  "icon": "Bookmark",         // key from our curated icon map, never a raw component name from the server
  "contentType": "objects",   // "objects" | "mixed"
  "position": "left",         // "left" | "right"
  "order": 1,                 // order among custom tabs in that sidebar
  "modes": ["studio", "reader"],
  "enabled": true,
  "createdAt": "…", "updatedAt": "…"
}
```

### 4.2 Endpoints
| Purpose | Method & path | Body / response |
|---|---|---|
| List the book's custom tabs | `GET /books/:bookId/custom-tabs` | `CustomTab[]` |
| Create | `POST /books/:bookId/custom-tabs` | `{ label, icon, contentType, position, modes }` → `CustomTab` |
| Update (rename, icon, visibility) | `PATCH /books/:bookId/custom-tabs/:tabId` | partial → `CustomTab` |
| Reorder | `PUT /books/:bookId/custom-tabs/order` | `{ position, ids: [] }` |
| Delete (cascades content) | `DELETE /books/:bookId/custom-tabs/:tabId` | `204` |
| Read a tab's content for a chapter | `GET /chapters/:chapterId/custom-tabs/:tabId` | same item shape as `getTabObjects` / enriching contents |
| Save a tab's content for a chapter | `POST /chapters/:chapterId/custom-tabs/:tabId` | same body as `updateTabObjects` |

> **Backend questions:** Which axios instance / service hosts this (`instance` or `NewInstance`)? Is `bookId` enough, or do custom tabs also need to be scoped by content language, the way pages are? Does delete cascade on the server?

### 4.3 Content reuse
Custom tabs **do not add new body components**. They reuse what exists:
- `contentType: "objects"` → `List` (same behaviour as Recalls)
- `contentType: "mixed"` → `List` in enriching-content mode (text, links, files, objects)

`List` is tied to `tab.name` and the built-in endpoints today, so it gets **optional `fetchItems` / `saveItems` props**. When they are given, they override the built-in calls. Built-in tabs keep working unchanged, and custom tabs pass functions that call the custom-tab endpoints. The react-query key becomes `["tab-objects", tab.name, chapterId]`, and custom tabs use `tab.name = key`, so caches never collide.

---

## 5. Implementation Plan

### Phase 0 — Mock service (because the APIs are not ready) ✅ Done
- `src/services/customTabs.api.js` holds `getCustomTabs`, `createCustomTab`, `updateCustomTab`, `reorderCustomTabs`, `deleteCustomTab`, `getCustomTabItems`, `saveCustomTabItems`, and `toCustomTabItemsBody`.
  - Errors are handled like `services/api.js`: a toast, then reads return `[]`, writes return `null`, and delete returns `false`.
  - `saveCustomTabItems(chapterId, tab, items)` takes the **tab** and the full list items. For the real API it builds the same body as the built-in tabs: `{ ids }` for `objects` and `{ enrichingContents }` for `mixed`. The mock stores the full items, because it has no object store to resolve ids against.
- `src/services/mocks/customTabs.mock.js` is a localStorage mock under the key `custom-tabs-mock-v1`, with an in-memory fallback and a 300 ms delay. It enforces the rules the backend should enforce:
  - an English label is required (max 40 chars) and must be unique per book, case-insensitive;
  - max 5 custom tabs per sidebar;
  - `position`, `order` and `key` are set by the server and cannot be patched; a partial `label` patch keeps the other language;
  - reorder must list every tab in that sidebar;
  - delete cascades to the tab's content in every chapter.
  Errors are thrown with the axios error shape, so mock and real failures are handled the same way.
- **Flag:** the mock is on **unless** `REACT_APP_CUSTOM_TABS_MOCK=false`. This differs from the original plan: because `.env` is gitignored, a default of "on" means nobody has to change their local `.env` while the backend is missing. Set it to `false` once the endpoints are live.
- Tests: `src/services/customTabs.api.test.js` (11 tests) covers the mock rules and the real request bodies. It mocks `../axios`, because CRA's Jest cannot parse axios' ESM build.

### Phase 1 — Data hook ✅ Done
> **As built:** `src/hooks/useCustomTabs.js`. While loading, or with no `bookId`, `customTabs` is a module-level empty array, so its reference stays stable. `createTab` / `updateTab` resolve to the result, or `null` on failure; `deleteTab` resolves to `true` / `false`. `moveTab(tabId, "up" | "down")` updates optimistically and rolls back on failure. `isSaving` is also returned. Tests: `src/hooks/useCustomTabs.test.js`.

- **New:** `src/hooks/useCustomTabs.js`, built on react-query:
  - `useQuery(["custom-tabs", bookId], getCustomTabs)`
  - Mutations for create / update / reorder / delete, with `invalidateQueries(["custom-tabs", bookId])`. Optimistic updates for reorder.
  - Returns `{ customTabs, leftCustomTabs, rightCustomTabs, createTab, updateTab, deleteTab, moveTab, isLoading }`.
- `bookId` comes from `useParams()` (it is already in every relevant route).

### Phase 2 — Merge custom tabs into the column pipeline ✅ Done
> **As built:**
> - `getTabsForSidebar(position, mode, customTabs)` adds custom tabs after the built-ins, using `toCustomTabConfig`. They go through the same `modes` / `enabled` filter. Tests: `src/utils/tabFiltering.customTabs.test.js`.
> - All four builders handle `config.isCustom` through `buildCustomTabColumn` (`columns/custom.columns.js`). The reader builders pass `reader: true`.
> - `List` takes `fetchItems` / `saveItems` / `contentType`. With `contentType: "mixed"` it behaves like Enriching Content, but without the reader's own "My items" section, which belongs only to the built-in tab. The query key format is unchanged (`tab-objects-<name>`); custom tabs use their `custom-<id>` key, so caches never collide.
> - `Studio.jsx` calls `useCustomTabs(bookId)` and passes the result to `useStudioColumns`. That covers Studio, book-author **and** the Reader, because `/read/...` also renders `Studio`.
> - `BookTabsLayout` accepts an optional `customTabs` prop. The `Book` page that uses it is not in `routes/index.js`, so nothing passes the prop yet.
> - Known gap: the empty-state text in a custom tab uses the English label. That is fixed in Phase 6 (i18n).

- **`src/utils/tabFiltering.js`:**
  - `getTabsForSidebar(position, mode, customTabs = [])` maps custom tabs to the same config shape (`component: "CustomTab"`, `isCustom: true`) and adds them **after** the built-ins (built-in orders stay as they are). The existing filtering then applies.
  - Add `"book-author"` to the valid modes in `validateTabConfig`. It is returned by `useAppMode` but not accepted by the validator today.
- **Column builders** (`columns/index.js`, `columns/reader.columns.js`):
  - Accept a `customTabs` param and pass it to `getTabsForSidebar`.
  - Before the `switch`, handle `config.isCustom` by returning `buildCustomTabColumn(config, ctx)`.
- **New:** `src/components/Studio/columns/custom.columns.js` with `buildCustomTabColumn`, which returns `{ id: key, label, isCustom: true, meta: tab, component: <List … fetchItems saveItems reader={isReader} /> }`.
- **`useStudioColumns`:** take `customTabs` and add it to the `useMemo` deps. Keep the existing ref pattern so the update-depth problems fixed before do not come back (see `docs/USESTUDIOCOLUMNS_INFINITE_RENDER_FIX_PLAN.md`). The `customTabs` reference must stay stable: use react-query's `data` directly and memoise any derived arrays.
- **`BookTabsLayout`:** call `useCustomTabs(bookId)` and pass the tabs to the reader builders, keeping only tabs where `modes.includes("reader") && enabled`.

### Phase 3 — Icons ✅ Done
> **As built:** `CUSTOM_TAB_ICONS` in `src/utils/book-icons.js` has 12 keys (`Bookmark`, `Star`, `Lightbulb`, `School`, `Quiz`, `Science`, `Calculate`, `Translate`, `Public`, `Palette`, `MusicNote`, `Extension`). The API stores these keys, so they must never be renamed. The default is `Bookmark`. `getColumnIcon(id, iconKey)` is used by `BookColumn`, `BookColumn2` and `StudioMobileTabBar`.

- **`src/utils/book-icons.js`:** add a `CUSTOM_TAB_ICONS` map (key → MUI icon, about 12 entries) and change `getColumnIcon(id, iconKey?)` so it checks the built-in map first, then `CUSTOM_TAB_ICONS[iconKey]`, then the fallback.
- `BookColumn` / `BookColumn2` / `StudioMobileTabBar` pass `column.meta?.icon`.

### Phase 4 — "+" button & Add dialog ✅ Done
> **As built (differences from the plan below):**
> - There is no separate `canAddTabs` prop. The `+` shows only when `onAddTab(position, onCreated)` is passed. `Studio.jsx` passes it except in reader mode or when there is no `bookId`. It goes `StudioLayout` → both `BookColumn`s and `StudioMobileTabBar`.
> - The modal is named **`custom-tab`** (`src/components/Modal/CustomTabModal/`) and handles both add and edit. Like `add-chapter`, it is an MUI `Dialog` that is special-cased in `Modal.jsx`. It calls `useCustomTabs(bookId)` itself; the query cache is shared with Studio, so Studio's tab list refreshes on its own.
> - The form uses react-hook-form and Yup. It checks:
>   - English label is required, max 40 characters, and must be unique in the book (case-insensitive, against the latest cached list);
>   - Arabic label is optional;
>   - the icon picker always has one icon selected;
>   - the content type is locked in edit mode, because changing it would orphan stored content;
>   - "Visible in Reader" maps to `modes`.
> - **Phone:** there are no sidebars, so an "Add tab" item is always in the **More** menu and the dialog shows a **Panel** select. A full panel (5 tabs) is disabled there.
> - **Full sidebar:** the `+` is disabled, with a tooltip, once a sidebar has 5 custom tabs.
> - **Opening the new tab:** `useStudioColumns` exposes `openColumnWhenReady(side, id)`. It activates the column as soon as it appears after the refetch. Desktop then re-measures the page areas, the tablet rail opens its drawer, and the phone opens the bottom sheet.
> - Tests: `src/components/Modal/CustomTabModal/CustomTabModal.test.js` (create, validation, phone panel select, edit, icon lookup).

- **`BookColumn.jsx`:** add new optional props `onAddTab?: () => void` and `canAddTabs?: boolean`. When both are set, render a `+` button after the mapped tab buttons in the collapsed `.tabs` list, and in the tablet rail. Give it `aria-label="Add tab"` and a Tooltip.
- **`bookColumn.module.scss`:** add an `.add-tab` style (dashed border, primary colour, separated from the tabs above).
- **`StudioLayout.jsx`:** pass `onAddTab={() => openModal("add-custom-tab", { position: "left" | "right", bookId })}` and `canAddTabs={!isReaderMode}`.
- **New modal:** `src/components/Modal/AddCustomTabModal/AddCustomTabModal.jsx`, registered in the global `Modal` switch. It is also used for **edit**: it takes an optional `tab` prop and pre-fills the form.
- After create: `setActiveLeftTab` / `setActiveRightTab` to the new column, so it opens right away.

### Phase 5 — Manage menu (rename / reorder / hide / delete) ✅ Done
> **As built:**
> - `src/components/Book/CustomTabMenu/CustomTabMenu.jsx` is a `⋮` menu with **Rename / change icon** (opens the `custom-tab` dialog in edit mode), **Move up / Move down** (disabled at the ends; custom tabs stay after the built-ins), **Hide in / Show in Reader** (toggles `"reader"` in `modes`) and **Delete tab**.
> - Delete asks for confirmation in an MUI `Dialog` that warns the content in every chapter will be removed. The panel collapses **before** the delete, so the column doesn't fall back to the first tab when the deleted one disappears.
> - The menu renders nothing for built-in tabs, or when no actions are passed (Reader mode).
> - It is shown in the desktop `BookColumnHeader` (new optional `actions` prop), the tablet `PanelSheet` (new optional `actions` prop) and the phone sheet in `StudioMobileTabBar`.
> - `Studio.jsx` builds the memoised `customTabActions` from its `useCustomTabs` instance and passes them through `StudioLayout`. They are not passed in reader mode.
> - Tests: `src/components/Book/CustomTabMenu/CustomTabMenu.test.js`.
> - Not done: the Studio tab list has no marker for tabs hidden in the Reader.

- **`BookColumnHeader.jsx`:** add an optional `actions` prop that renders a `⋮` MUI `Menu`. `BookColumn` passes it only when `column.isCustom && canAddTabs`.
- Delete uses an MUI confirm dialog, then `deleteTab`. If the deleted tab was active, the column collapses (`setActiveTab("")`).

### Phase 6 — i18n, permissions, polish ✅ Done
> **As built:**
> - `src/utils/customTabs.i18n.js` holds the EN/AR strings for the feature, with `useCustomTabsText()` in components and `tCustomTabs()` for toasts. Missing keys fall back to English. A test checks that every English key has an Arabic one. The app has no i18n library, so this follows the existing `{ en, ar }` + `getTabLabel` approach and is scoped to custom tabs.
> - Translated: the `+` button and its full-panel tooltip, the scroll arrows, the whole add/edit dialog (including Yup messages, which follow a language switch through a ref), the icon names, the `⋮` menu and delete confirmation, the phone "Add tab" item and the success toasts.
> - RTL:
>   - MUI `Tooltip` doesn't flip `placement`, so `BookColumn` now picks it from `side` and the language. This also fixes the existing rail tooltips, which pointed away from the editor in Arabic.
>   - The English label input is forced to `dir="ltr"` and the Arabic one to `dir="rtl"`.
>   - The delete title uses «» quotes in Arabic.
> - Custom tab content: `List` now receives the `{ en, ar }` label and resolves it with the current language. Custom tabs get an empty state ("No items yet. Click + to add some." / "Nothing here yet." in the Reader). Built-in tabs keep "<label> is empty".
> - Permissions: the `+` and `⋮` controls are only passed outside reader mode and with a `bookId`. There are no roles yet; when the backend adds them, gate `onAddTab` / `customTabActions` in `Studio.jsx`.
> - Not translated (existing, shared with built-in tabs): `List`'s "Add item" tooltip, the "Submit" button and "<label> is empty". Error messages come from the server (or the mock, in English).

- All new strings in EN/AR, following how the existing `{ en, ar }` labels are resolved (`getTabLabel`).
- RTL: the `+` button and menu must look right when `language === "ar"`.
- Permissions: show the `+` and the manage menu only in Studio / book-author modes (and, if the backend adds roles, only for the author role).
- Empty state in a new custom tab: "No items yet — click + to add".

---

## 6. Files Touched

| File | Change |
|---|---|
| `src/services/customTabs.api.js` | **new**: API functions with mock switch |
| `src/services/mocks/customTabs.mock.js` | **new**: localStorage mock |
| `src/hooks/useCustomTabs.js` | **new**: react-query hook |
| `src/components/Studio/columns/custom.columns.js` | **new**: `buildCustomTabColumn` |
| `src/components/Modal/AddCustomTabModal/*` | **new**: add/edit dialog |
| `src/components/Modal/Modal.jsx` (registry) | register `add-custom-tab` |
| `src/utils/tabFiltering.js` | merge custom tabs; validator modes |
| `src/utils/book-icons.js` | custom icon map + `iconKey` param |
| `src/components/Studio/columns/index.js` / `reader.columns.js` | accept and render custom tabs |
| `src/components/Studio/hooks/useStudioColumns.js` | accept `customTabs` |
| `src/components/Studio/Studio.jsx` / `StudioLayout.jsx` | fetch custom tabs; wire `onAddTab` |
| `src/components/Book/BookColumn/BookColumn.jsx` + scss | `+` button (columns + rail); manage menu |
| `src/components/Book/BookColumnHeader/BookColumnHeader.jsx` | optional `actions` menu |
| `src/components/Studio/components/StudioMobileTabBar.jsx` | "Add tab" entry |
| `src/layouts/BookTabsLayout/BookTabsLayout.jsx` | show custom tabs in Reader |
| `src/components/Tabs/List/List.jsx` | optional `fetchItems` / `saveItems` overrides |
| `.env` | `REACT_APP_CUSTOM_TABS_MOCK=false` once the backend is ready (mock is the default) |

---

## 7. Testing Checklist
- [ ] `+` shows at the bottom of the collapsed left and right lists in Studio, on desktop, tablet rail and phone.
- [ ] `+` is **not** shown in the Reader.
- [ ] Creating a tab adds it to the right sidebar, opens it, and keeps it after a reload (mock: localStorage).
- [ ] The tab shows in every chapter of the same book and in **no other book**.
- [ ] Adding items in chapter A does not show them in chapter B (content is per chapter).
- [ ] Rename / icon change / reorder / hide-in-reader / delete all work. Deleting the open tab collapses the column.
- [ ] Duplicate labels are rejected, and an empty EN label is rejected.
- [ ] Built-in tabs behave exactly as before (regression check: Recalls, Glossary, Enriching Content, Thumbnails).
- [ ] No "Maximum update depth" warnings from `useStudioColumns`.
- [ ] Arabic / RTL layout is correct.

---

## 8. Open Questions (please decide during review)
1. ~~**Scope:**~~ **Decided: per book.** Still open: should they also vary by content language?
2. ~~**Sidebars:**~~ **Decided: both sidebars.**
3. **Content types:** Are `objects` and `mixed` enough for v1, or is a "rich text page" tab type needed?
4. **Reader visibility:** Visible by default, with a per-tab toggle (as planned)?
5. **Ordering:** Should custom tabs be placeable *between* built-in tabs, or always after them (v1)?
6. **Limits:** A maximum number of custom tabs per sidebar? (The collapsed vertical list has limited height; proposed max 5 per side.)
7. **Delete:** Hard delete with cascade, or soft delete (hide) so content can be recovered?
