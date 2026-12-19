import React from "react";
import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomTabModal from "./CustomTabModal";
import { getCustomTabs } from "../../../services/customTabs.api";
import { customTabsQueryKey } from "../../../hooks/useCustomTabs";
import {
  resetCustomTabsMock,
  seedCustomTabsMock,
} from "../../../services/mocks/customTabs.mock";
import { getColumnIcon, CUSTOM_TAB_ICONS } from "../../../utils/book-icons";
import { useStore } from "../../../store/store";

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// The mock path never touches the network; CRA's Jest also can't parse axios' ESM build
jest.mock("../../../axios", () => ({ __esModule: true, default: {} }));

const BOOK = "book-1";

const seedTab = (body) =>
  seedCustomTabsMock(BOOK, [
    { label: { en: "Old" }, contentType: "objects", position: "left", ...body },
  ])[0];

// In the app Studio has already loaded the book's tabs; seed the cache the same way
const renderModal = async (tab) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(customTabsQueryKey(BOOK), await getCustomTabs(BOOK));
  const handleCloseModal = jest.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <CustomTabModal
        open
        bookId={BOOK}
        tab={tab}
        handleCloseModal={handleCloseModal}
      />
    </QueryClientProvider>
  );
  return { handleCloseModal };
};

beforeEach(() => {
  resetCustomTabsMock();
});

test("pre-fills the form and saves changes", async () => {
  const tab = seedTab({ contentType: "mixed" });
  const { handleCloseModal } = await renderModal(tab);

  expect(screen.getByText("Edit Tab")).toBeInTheDocument();
  const label = screen.getByLabelText(/Label \(English\)/);
  expect(label).toHaveValue("Old");
  userEvent.clear(label);
  userEvent.type(label, "New");
  userEvent.click(screen.getByRole("checkbox", { name: "Visible in Reader" }));
  userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(handleCloseModal).toHaveBeenCalled());
  expect((await getCustomTabs(BOOK))[0]).toMatchObject({
    label: { en: "New" },
    contentType: "mixed",
    modes: ["studio"],
  });
});

test("is edit-only: no panel picker and the content type is locked", async () => {
  await renderModal(seedTab());

  expect(screen.queryByLabelText("Panel")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
  expect(
    screen.getByText("The content type cannot be changed after the tab is created.")
  ).toBeInTheDocument();
});

test("requires an English label", async () => {
  const { handleCloseModal } = await renderModal(seedTab());

  userEvent.clear(screen.getByLabelText(/Label \(English\)/));
  userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("English label is required")).toBeInTheDocument();
  expect(handleCloseModal).not.toHaveBeenCalled();
});

test("rejects a label already used in this book", async () => {
  seedTab({ label: { en: "Vocabulary" }, position: "right" });
  const { handleCloseModal } = await renderModal(seedTab());

  const label = screen.getByLabelText(/Label \(English\)/);
  userEvent.clear(label);
  userEvent.type(label, "vocabulary");
  userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    await screen.findByText("A tab with this name already exists in this book")
  ).toBeInTheDocument();
  expect(handleCloseModal).not.toHaveBeenCalled();
});

test("getColumnIcon prefers built-in icons, then the custom icon key", () => {
  const recalls = getColumnIcon("recalls");
  expect(getColumnIcon("recalls", "Science")).toBe(recalls);
  expect(getColumnIcon("custom-1", "Science")).toBe(CUSTOM_TAB_ICONS.Science.Icon);
  expect(getColumnIcon("custom-1", "Unknown")).toBe(getColumnIcon("custom-1"));
});

test("shows Arabic text and messages when the language is Arabic", async () => {
  useStore.setState({ language: "ar" });
  try {
    await renderModal(seedTab());

    expect(screen.getByText("تعديل التبويب")).toBeInTheDocument();
    userEvent.clear(screen.getByLabelText(/الاسم \(بالإنجليزية\)/));
    userEvent.click(screen.getByRole("button", { name: "حفظ" }));
    expect(
      await screen.findByText("الاسم بالإنجليزية مطلوب")
    ).toBeInTheDocument();
  } finally {
    useStore.setState({ language: "en" });
  }
});
