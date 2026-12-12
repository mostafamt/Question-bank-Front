# Add Book Feature — Implementation Plan

> Status: **Implemented** (2026-12-12). Decisions: Option A (`BookSelect` with a
> "New Book" menu item), and the preface chapter is auto-selected. For the other open
> questions we took the defaults: an info toast instead of polling, `objectives` as
> plain text, and no sub-domain or grade fields.

## Goal

Let the user create a new book from the landing page (`AddBook.jsx`), the same way
they can already create a chapter with **Blank Chapter** → `AddChapterModal`.

## API contract (from the Postman collection)

`POST {{baseUrl}}/api/books` sends `multipart/form-data` and returns **201**.

| Field         | Type   | Required | Notes                                          |
|---------------|--------|----------|------------------------------------------------|
| `title`       | text   | yes      | e.g. "Chemistry grade 101"                     |
| `domainId`    | text   | –        | id from `src/config/data/domainList.json`      |
| `domainName`  | text   | –        | name matching `domainId`                       |
| `language`    | text   | –        | one of `en, ar, fr, es, it, de`                |
| `objectives`  | text   | –        | free text (the example sends an empty string)  |
| `description` | text   | –        | free text                                      |
| `file`        | file   | –        | optional PDF; its pages go into a preface chapter |

Example response (shortened):

```json
{
  "_id": "6b1aacadc5178f00080fb903",
  "title": "Chemistry grade 101",
  "chapters": ["6b1aacadc5178f00080fb90c"],
  "prefaceChapterId": "6b1aacadc5178f00080fb90c",
  "language": "en",
  "domainId": "...", "domainName": "Science",
  "grade": 1, "glossary": [], "objects": [], "toc": [], "specialTabs": [],
  "message": "Book created. Preface PDF pages will be processed.",
  "pdfImportStatus": "processing"
}
```

Notes:
- The default axios instance (`src/axios.js`) already uses `REACT_APP_REMOTE_URL`
  (`.../api`) and attaches the auth token, so the call is `axios.post("/books", formData)`.
- The backend always creates a **preface chapter** (`prefaceChapterId`). When a PDF
  is sent, its pages are processed in the background (`pdfImportStatus: "processing"`).

## How Add Chapter works today (pattern to copy)

| Piece          | File                                                        |
|----------------|-------------------------------------------------------------|
| API function   | `src/api/bookapi.js` → `createChapter()` (JSON, or FormData when there is a file) |
| Modal          | `src/components/Modal/AddChapterModal/AddChapterModal.jsx`  |
| Modal registry | `src/components/Modal/Modal.jsx` → `name === "add-chapter"` |
| Trigger        | `ChapterSelect` menu item **Blank Chapter** → `AddBook.handleBlankChapter()` → `openModal("add-chapter", { bookId, onChapterCreated })` |
| After success  | invalidate the `chapters-${bookId}` query and `setValue("chapter", newId)` |

## Implementation steps

### 1. API — `src/api/bookapi.js`

Add `createBook(payload)`. It always sends FormData, because that is the only body
format the collection documents:

```js
export const createBook = async (payload) => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      formData.append(key, value);
    }
  });
  const res = await axios.post("/books", formData);
  return res.data;
};
```

### 2. Modal — `src/components/Modal/AddBookModal/AddBookModal.jsx` (new)

Model it on `AddChapterModal` (MUI `Dialog`, same header/footer, Cancel/Save,
spinner while saving, `toast` on success and error).

Form fields:
- **Title** (required, show an inline error when empty)
- **Description** (multiline)
- **Objectives** (multiline)
- **Language**: `Select` filled from `languageList.json` (all 6 codes), default `en`
- **Domain**: `Select` filled from `domainList`, which sets both `domainId` and `domainName`
- **PDF file** (optional): same Upload/Replace/Remove control and PDF type check as `AddChapterModal`

Props: `open`, `handleCloseModal`, `onBookCreated(book)`.

On success:
- `toast.success(res.message || "Book created")`
- if `pdfImportStatus === "processing"`, also show an info toast:
  "Preface pages are being processed and may take a moment to appear."
- reset the form, close the modal, and call `onBookCreated(res)`

> Optional refactor (not required): the PDF picker is the same in both modals. We
> could move it into a shared `PdfFilePicker` component. I suggest we do this only
> if you want it, to keep this change small.

### 3. Register the modal — `src/components/Modal/Modal.jsx`

```jsx
if (name === "add-book") {
  return <AddBookModal open={opened} handleCloseModal={closeModal} {...props} />;
}
```

### 4. Trigger — a "New Book" entry in the Book dropdown

Right now the Book field is a native `<select>` (`src/components/Select/Select.jsx`).
A native select can't hold a clean action item, so there are two options:

- **Option A (recommended): new `BookSelect` component** in `src/components/BookSelect/`,
  shaped like `ChapterSelect` (a trigger button plus an MUI `Menu`). The menu has
  **New Book** at the top, a divider, then the list of books. It reuses the
  `chapterSelect.module.scss` look (or a copy of it) so both fields match.
  `AddBook.jsx` then registers a hidden `book` input, as it already does for `chapter`.
- **Option B (smaller change):** keep the native select and put a small "+ New Book"
  button or icon next to the Book label.

### 5. Wire it up in `src/pages/AddBook/AddBook.jsx`

```js
const handleNewBook = () => {
  openModal("add-book", {
    onBookCreated: (book) => {
      queryClient.invalidateQueries(["books"]);
      setValue("book", book._id);
      setValue("chapter", book.prefaceChapterId ?? "");
    },
  });
};
```

- After the `books` query refetches, the new book is selected and its chapters load
  through the existing `chapters-${bookId}` query.
- Pre-selecting `prefaceChapterId` lets the user press **Author** right away.
  (See open question 1.)
- If Option A is chosen, selecting a different book should also clear `chapter`,
  which matches what the native select effectively does now.

## Files touched

| File | Change |
|------|--------|
| `src/api/bookapi.js` | add `createBook` |
| `src/components/Modal/AddBookModal/AddBookModal.jsx` | **new** |
| `src/components/Modal/Modal.jsx` | register `"add-book"` |
| `src/components/BookSelect/BookSelect.jsx` (+ scss) | **new** (Option A only) |
| `src/pages/AddBook/AddBook.jsx` | use `BookSelect` / button, add `handleNewBook` |

## Manual test checklist

1. Create a book with only a title → 201, toast shown, book is selected in the dropdown.
2. Create a book with every field and a PDF → info toast about processing; the
   preface chapter shows up in the Chapter dropdown.
3. Leave the title empty → inline error, no request sent.
4. Pick a non-PDF file → error toast, the file is rejected.
5. Make the server fail (e.g. while offline) → error toast with the server
   message; the modal stays open with its data kept.
6. Language `ar` → the book is saved with `language: "ar"`.
7. After creating, **Blank Chapter** still works for the new book.

## Open questions for review

1. After creating a book, should the **preface chapter be auto-selected**, or should
   only the book be selected?
2. Trigger UI: **Option A** (menu item inside a `BookSelect`, like Blank Chapter) or
   **Option B** (a "+" button next to the native select)?
3. When a PDF is uploaded, should we **poll** until `pdfImportStatus` is done before
   the user can open the preface chapter, or is an info toast enough? (The collection
   has no status endpoint, so polling would mean refetching the chapter's pages.)
4. Is `objectives` plain text, or a list (one objective per line)?
5. Should the book form also have **sub-domain** or **grade** fields? The response
   includes `grade: 1`, but the request in the collection doesn't send it.
