# Glossary Word Lookup — Implementation Plan

> Status: **Implemented** (2026-12-12). Decisions: both parts (author auto-fill and
> reader search); the author saves only the definition text. For the other open
> questions we took the defaults: looked-up words aren't added to the student's list,
> the tag chip is shown, the bearer token is sent, and phase 4 is not planned yet.
>
> **Update:** author mode now uses the same `GlossaryLookup` search box and card as
> reader mode, in place of the Look up button in `GlossaryModal` (that modal is back
> to its original form). In author mode the card has an **Add to glossary** button,
> or **Update definition** when the term is already in the list. It saves only the
> definition text, and the change is kept by the tab's **Submit**.

## Goal

Use the new `POST /api/glossary/lookup` endpoint in the **Glossary & Keywords** tab
so that:

1. **Author mode (Studio):** when adding or editing a term, the author can press
   **Look up** and the definition is filled in for them.
2. **Reader mode:** a student can type any word in a search box at the top of the
   tab and see its definition, image, summary and a "Read more" link.

## API contract (from the Postman collection)

`POST {{baseUrl}}/api/glossary/lookup`, with a JSON body:

```json
{ "word": "cell", "chapterId": "6a26b1d7f5ba640be7ceb64d" }
```

- Both `word` and `chapterId` are required. The collection sends it with no auth.
- How the backend picks the definition: a definition tagged to the chapter first,
  then an existing AI definition, then a **newly generated** one. So the first lookup
  of a new word can be slow because of AI generation.

Response (200, shortened). The field we use is **`definition`**, which is the single
best definition. `definitions[]` holds every definition stored for the term.

```json
{
  "_id": "330d6a175708a7ba768ea078",
  "term": "cell",
  "language": "en",
  "domainName": "Science",
  "subDomainName": "Biology",
  "definitions": [ { "definition": "...", "tag": "AI", "...": "..." } ],
  "definition": {
    "definition": "The basic structural, functional, and biological unit of all known organisms...",
    "image": "https://upload.wikimedia.org/.../Animal_cell_structure_en.svg.png",
    "summary": "Cells are the fundamental units that make up all living things...",
    "explanation": "https://en.wikipedia.org/wiki/Cell_(biology)",
    "tag": "AI"
  }
}
```

## How the Glossary tab works today

| Piece | File | Notes |
|-------|------|-------|
| Tab list (author and reader) | `src/components/Tabs/List/List.jsx` | `tab.name === "glossary"` branch; loads with `getTabObjects(chapterId, "glossary")` and saves with `updateTabObjects(..., { glossary: [...] })` using `status: added/updated/deleted` |
| Row | `src/components/Tabs/GlossaryListItem/GlossaryListItem.jsx` | Collapsible row that shows `item.definition` as **plain text**; edit/delete buttons in author mode, up/down "go to term" buttons in reader mode |
| Add/Edit form | `src/components/Modal/GlossaryModal/GlossaryModal.jsx` | `term` + `definition` text fields; `onSubmit(term, definition)` |
| Rendered in | `src/components/Studio/columns/index.js` (author), `.../reader.columns.js` (reader, `reader` prop) | |
| Unused | `src/components/Tabs/GlossaryAndKeywords/GlossaryAndKeywords.jsx` | not imported anywhere; leave it alone |

## Implementation steps

### 1. API — `src/services/api.js`

Add the function next to `getGlossaryAndKeywords`, using the default instance
(`axios2`, which points to `REACT_APP_REMOTE_URL`, the same host as the collection):

```js
export const lookupGlossaryWord = async ({ word, chapterId }) => {
  const res = await axios2.post("/glossary/lookup", { word, chapterId });
  return res.data;
};
```

It **throws** instead of showing a toast, so each caller can choose how to show the
error (an inline message in the reader, a toast in the modal).

### 2. Author mode — "Look up" button in `GlossaryModal`

- `List.jsx` passes `chapterId` into `openModal("glossary", { ..., chapterId })` in
  both `onClickPlus` and `handleEdit`.
- `GlossaryModal` adds a **Look up** button (a search icon inside the Term field
  through `InputAdornment`, or a button next to it). It is disabled while the term
  is empty or a lookup is running.
- On click:
  - call `lookupGlossaryWord({ word: term.trim(), chapterId })` through `useMutation`
  - on success, put `res.definition.definition` into the Definition field
  - if the definition field already has text, **ask before replacing it**. An inline
    "Replace current definition?" message is simpler than a confirm dialog, and
    browser dialogs are not allowed here.
  - show a small caption with the source, e.g. `Source: AI` from `definition.tag`
  - on error, `toast.error(...)`
- Pressing Enter in the Term field runs the lookup (only when the definition is empty).

Nothing else changes: the term is still saved through the tab's existing **Submit**.

### 3. Reader mode — search box at the top of the Glossary tab

New component `src/components/Tabs/GlossaryLookup/GlossaryLookup.jsx` (+ scss),
rendered by `List.jsx` only when `reader && tab.name === GLOSSARY_KEYWORDS.name`,
above the `<ul>`.

UI:
- A `TextField` with placeholder "Look up a word…" and a search icon button. It
  submits on Enter.
- While loading: a spinner plus the text "Finding definition…" (AI generation can
  take a few seconds).
- Result card (MUI `Card`):
  - **term** as the heading, plus a small `tag` chip (e.g. "AI" / "Chapter")
  - `definition` text
  - `image` (if any) with `loading="lazy"`, `max-height: 160px`, `object-fit: contain`
  - `summary` in a collapsible "More" section
  - `explanation` shown as a **Read more** link (`target="_blank" rel="noopener noreferrer"`)
  - a close (×) button to clear the result
- Error: an inline message such as "Couldn't find a definition for "xyz"."

Data fetching: `useMutation({ mutationFn: lookupGlossaryWord })`, keeping only the
latest result in state. Caching (optional): use
`useQuery({ queryKey: ["glossary-lookup", chapterId, word.toLowerCase()], enabled: false })`
plus `refetch()`, so looking up the same word again is instant. **I suggest the
`useQuery` version** because lookups are idempotent reads, even though the method is POST.

Shortcut: if the word typed matches an existing chapter term in `objects`
(case-insensitive), we still call the API (it prefers the chapter definition anyway)
and also scroll to and expand that row, so its "go to term" buttons are easy to reach.

### 4. (Optional, later) Look up selected text on the page

The endpoint also allows "select a word on the page → see its definition". The
reader pages are images plus block areas, and I found no text-selection handling in
the reader, so this needs its own design. **It is out of scope for this plan**; listed
as a possible next phase.

## Files touched

| File | Change |
|------|--------|
| `src/services/api.js` | add `lookupGlossaryWord` |
| `src/components/Modal/GlossaryModal/GlossaryModal.jsx` | Look up button, `chapterId` prop, fill in the definition |
| `src/components/Tabs/List/List.jsx` | pass `chapterId` to the modal; render `GlossaryLookup` in reader mode |
| `src/components/Tabs/GlossaryLookup/GlossaryLookup.jsx` (+ `.module.scss`) | **new** |

## Manual test checklist

1. Reader: look up a term that the chapter defines → the chapter definition is shown.
2. Reader: look up a common word the chapter doesn't have → an AI definition, image
   and Read more link are shown; the spinner shows during the wait.
3. Reader: look up the same word again → instant (cached).
4. Reader: empty input → the button is disabled, no request is sent.
5. Reader: make the network fail → an inline error; the tab still works.
6. Author: Add term → type "cell" → Look up → the definition is filled in → Add →
   Submit saves it.
7. Author: Edit a term that already has a definition → Look up asks before replacing.
8. Arabic chapter: the lookup works and the text shows correctly in RTL.

## Open questions for review

1. **Scope:** both parts (author auto-fill + reader search), or only one of them?
2. Author auto-fill: copy only `definition.definition` into the term, or also store
   `image` / `summary` / `explanation` on the glossary item? (The save API currently
   only shows `term` + `definition`; adding fields needs the backend to accept them.)
3. Reader: should looked-up words also be **added to the student's list** in the
   tab (only in the session, or saved per student)? This plan only shows the result.
4. Should the tag chip be shown to students at all (e.g. hide "AI")?
5. The collection marks the request as `noauth`. Is it fine to send the bearer token
   anyway (the default axios instance always attaches it)?
6. Do you want phase 4 (select a word on the page to look it up) planned next?
