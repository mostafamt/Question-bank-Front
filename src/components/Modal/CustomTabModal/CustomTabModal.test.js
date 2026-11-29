import React from "react";
import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomTabModal from "./CustomTabModal";
import {
  createCustomTab,
  getCustomTabs,
} from "../../../services/customTabs.api";
import { customTabsQueryKey } from "../../../hooks/useCustomTabs";
import { resetCustomTabsMock } from "../../../services/mocks/customTabs.mock";
import { getColumnIcon, CUSTOM_TAB_ICONS } from "../../../utils/book-icons";
import { useStore } from "../../../store/store";

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// The mock path never touches the network; CRA's Jest also can't parse axios' ESM build
jest.mock("../../../axios", () => ({ __esModule: true, default: {} }));

const BOOK = "book-1";

// In the app Studio has already loaded the book's tabs; seed the cache the same way
const renderModal = async (props = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(customTabsQueryKey(BOOK), await getCustomTabs(BOOK));
  const handleCloseModal = jest.fn();
  const onSaved = jest.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <CustomTabModal
        open
        bookId={BOOK}
        position="left"
        handleCloseModal={handleCloseModal}
        onSaved={onSaved}
        {...props}
      />
    </QueryClientProvider>
  );
  return { handleCloseModal, onSaved };
};

beforeEach(() => {
  resetCustomTabsMock();
});

test("creates a tab in the clicked sidebar and closes", async () => {
  const { handleCloseModal, onSaved } = await renderModal({ position: "right" });

  userEvent.type(screen.getByLabelText(/Label \(English\)/), "Vocabulary");
  userEvent.click(screen.getByRole("button", { name: "Science" }));
  userEvent.click(screen.getByRole("button", { name: "Add" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(onSaved.mock.calls[0][0]).toMatchObject({
    label: { en: "Vocabulary", ar: "" },
    icon: "Science",
    position: "right",
    contentType: "objects",
    modes: ["studio", "reader"],
  });
  expect(handleCloseModal).toHaveBeenCalled();
  // The "+" decided the sidebar, so the dialog doesn't ask
  expect(screen.queryByLabelText("Panel")).not.toBeInTheDocument();
});

test("requires an English label", async () => {
  const { onSaved } = await renderModal();

  userEvent.click(screen.getByRole("button", { name: "Add" }));

  expect(await screen.findByText("English label is required")).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

test("rejects a label already used in this book", async () => {
  await createCustomTab(BOOK, {
    label: { en: "Vocabulary" },
    contentType: "objects",
    position: "right",
  });
  const { onSaved } = await renderModal();

  userEvent.type(screen.getByLabelText(/Label \(English\)/), "vocabulary");
  userEvent.click(screen.getByRole("button", { name: "Add" }));

  expect(
    await screen.findByText("A tab with this name already exists in this book")
  ).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

test("asks for the panel when opened without a position (phone)", async () => {
  const { onSaved } = await renderModal({ position: undefined });

  expect(screen.getByLabelText("Panel")).toBeInTheDocument();
  userEvent.type(screen.getByLabelText(/Label \(English\)/), "Notes");
  userEvent.click(screen.getByRole("button", { name: "Add" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(onSaved.mock.calls[0][0].position).toBe("left");
});

test("edit mode pre-fills the form and saves changes", async () => {
  const tab = await createCustomTab(BOOK, {
    label: { en: "Old" },
    contentType: "mixed",
    position: "left",
  });
  const { onSaved } = await renderModal({ tab });

  const label = screen.getByLabelText(/Label \(English\)/);
  expect(label).toHaveValue("Old");
  userEvent.clear(label);
  userEvent.type(label, "New");
  userEvent.click(screen.getByRole("checkbox", { name: "Visible in Reader" }));
  userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(onSaved.mock.calls[0][0]).toMatchObject({
    label: { en: "New" },
    contentType: "mixed",
    modes: ["studio"],
  });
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
    await renderModal();

    expect(screen.getByText("إضافة تبويب")).toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: "إضافة" }));
    expect(
      await screen.findByText("الاسم بالإنجليزية مطلوب")
    ).toBeInTheDocument();
  } finally {
    useStore.setState({ language: "en" });
  }
});
