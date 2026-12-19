import React from "react";
import "@testing-library/jest-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SpecialTabsPanel from "./SpecialTabsPanel";
import { useStore } from "../../store/store";

const SPECIAL_TABS = [
  { id: "1", name: "Guiding Question", description: "Why do things float?", blocks: [] },
  { id: "2", name: "Engaging Introduction", description: "", blocks: [] },
  {
    id: "3",
    name: "Nature of Science",
    description: "",
    blocks: [
      { _id: "b1", title: "Block one", pageId: "p1", blockId: "blk1" },
      { _id: "b2", title: "Block two" },
    ],
  },
];

const heading = () => screen.getByRole("heading", { level: 3 });
const openDrawer = () =>
  userEvent.click(screen.getByRole("button", { name: "Choose special tab" }));
const drawerList = () => screen.getByRole("list", { name: "Special Tabs" });

beforeEach(() => {
  useStore.setState({ language: "en" });
});

test("shows the first special tab by default", () => {
  render(<SpecialTabsPanel specialTabs={SPECIAL_TABS} />);

  expect(heading()).toHaveTextContent("Guiding Question");
  expect(screen.getByText("Why do things float?")).toBeInTheDocument();
  expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Special Tabs" })).not.toBeInTheDocument();
});

test("the drawer lists every special tab and switches the selection", async () => {
  render(<SpecialTabsPanel specialTabs={SPECIAL_TABS} />);

  openDrawer();
  const items = within(drawerList()).getAllByRole("button");
  expect(items.map((item) => item.textContent)).toEqual([
    "Guiding Question",
    "Engaging Introduction",
    "Nature of Science",
  ]);
  expect(items[0]).toHaveAttribute("aria-current", "true");

  userEvent.click(items[2]);

  expect(heading()).toHaveTextContent("Nature of Science");
  await waitFor(() =>
    expect(screen.queryByRole("list", { name: "Special Tabs" })).not.toBeInTheDocument()
  );
});

test("blocks with a page and block id navigate to the block", () => {
  const navigateToBlock = jest.fn();
  render(
    <SpecialTabsPanel
      specialTabs={[SPECIAL_TABS[2]]}
      navigateToBlock={navigateToBlock}
    />
  );

  userEvent.click(screen.getByRole("button", { name: "Block one" }));
  expect(navigateToBlock).toHaveBeenCalledWith("p1", "blk1");
  // No page/block reference: shown, but not clickable
  expect(screen.getByText("Block two")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Block two" })).not.toBeInTheDocument();
});

test("renders nothing without special tabs", () => {
  const { container } = render(<SpecialTabsPanel specialTabs={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test("shows Arabic strings when the language is Arabic", () => {
  useStore.setState({ language: "ar" });
  render(<SpecialTabsPanel specialTabs={SPECIAL_TABS.slice(1)} />);

  expect(screen.getByRole("button", { name: "اختر تبويبًا خاصًا" })).toBeInTheDocument();
  expect(screen.getByText("لا يوجد محتوى بعد.")).toBeInTheDocument();
});
