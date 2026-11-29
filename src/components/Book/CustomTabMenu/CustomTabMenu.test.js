import React from "react";
import "@testing-library/jest-dom";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CustomTabMenu from "./CustomTabMenu";

const customColumn = (id, overrides = {}) => ({
  id: `custom-${id}`,
  label: { en: `Tab ${id}` },
  isCustom: true,
  meta: {
    _id: id,
    key: `custom-${id}`,
    label: { en: `Tab ${id}` },
    modes: ["studio", "reader"],
    ...overrides,
  },
});

const builtIn = { id: "recalls", label: { en: "Recalls" } };
const a = customColumn("a");
const b = customColumn("b");
const columns = [builtIn, a, b];

const makeActions = () => ({
  onEdit: jest.fn(),
  onMove: jest.fn(),
  onToggleReader: jest.fn(),
  onDelete: jest.fn(() => Promise.resolve(true)),
});

const openMenu = () =>
  userEvent.click(screen.getByRole("button", { name: "Tab options" }));

test("renders nothing for built-in tabs or without actions", () => {
  const { container, rerender } = render(
    <CustomTabMenu column={builtIn} columns={columns} actions={makeActions()} />
  );
  expect(container).toBeEmptyDOMElement();

  rerender(<CustomTabMenu column={a} columns={columns} />);
  expect(container).toBeEmptyDOMElement();
});

test("move up/down are disabled at the ends of the custom tabs", () => {
  const actions = makeActions();
  render(<CustomTabMenu column={a} columns={columns} actions={actions} />);

  openMenu();

  // First custom tab: can't go above it (built-ins stay first)
  expect(screen.getByRole("menuitem", { name: "Move up" })).toHaveAttribute(
    "aria-disabled",
    "true"
  );
  userEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
  expect(actions.onMove).toHaveBeenCalledWith(a.meta, "down");
});

test("edit and reader toggle call their actions", () => {
  const actions = makeActions();
  const hidden = customColumn("c", { modes: ["studio"] });
  const { rerender } = render(
    <CustomTabMenu column={a} columns={columns} actions={actions} />
  );

  openMenu();
  userEvent.click(screen.getByRole("menuitem", { name: "Rename / change icon" }));
  expect(actions.onEdit).toHaveBeenCalledWith(a.meta);

  openMenu();
  userEvent.click(screen.getByRole("menuitem", { name: "Hide in Reader" }));
  expect(actions.onToggleReader).toHaveBeenCalledWith(a.meta);

  rerender(
    <CustomTabMenu column={hidden} columns={[hidden]} actions={actions} />
  );
  openMenu();
  expect(
    screen.getByRole("menuitem", { name: "Show in Reader" })
  ).toBeInTheDocument();
});

test("delete asks for confirmation, collapses the panel, then deletes", () => {
  const actions = makeActions();
  const onBeforeDelete = jest.fn();
  render(
    <CustomTabMenu
      column={b}
      columns={columns}
      actions={actions}
      onBeforeDelete={onBeforeDelete}
    />
  );

  openMenu();
  userEvent.click(screen.getByRole("menuitem", { name: "Delete tab" }));

  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Delete “Tab b”?")).toBeInTheDocument();
  expect(actions.onDelete).not.toHaveBeenCalled();

  userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(onBeforeDelete).toHaveBeenCalled();
  expect(actions.onDelete).toHaveBeenCalledWith(b.meta);
  expect(onBeforeDelete.mock.invocationCallOrder[0]).toBeLessThan(
    actions.onDelete.mock.invocationCallOrder[0]
  );
});

test("cancelling the confirmation deletes nothing", () => {
  const actions = makeActions();
  render(<CustomTabMenu column={b} columns={columns} actions={actions} />);

  openMenu();
  userEvent.click(screen.getByRole("menuitem", { name: "Delete tab" }));
  userEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(actions.onDelete).not.toHaveBeenCalled();
});
