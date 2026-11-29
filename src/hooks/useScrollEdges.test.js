import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import useScrollEdges from "./useScrollEdges";

// jsdom has no layout: give the scroller fixed sizes and a settable scrollTop
const setLayout = (element, { clientHeight, scrollHeight, scrollTop }) => {
  Object.defineProperty(element, "clientHeight", {
    configurable: true,
    value: clientHeight,
  });
  Object.defineProperty(element, "scrollHeight", {
    configurable: true,
    value: scrollHeight,
  });
  element.scrollTop = scrollTop;
};

const Probe = () => {
  const { ref, canScrollUp, canScrollDown, scrollByPage } = useScrollEdges();
  return (
    <>
      <div data-testid="scroller" ref={ref} />
      <span data-testid="edges">{`${canScrollUp},${canScrollDown}`}</span>
      <button onClick={() => scrollByPage(1)}>down</button>
    </>
  );
};

const edges = () => screen.getByTestId("edges").textContent;

test("reports which edges have more content as the list scrolls", () => {
  render(<Probe />);
  const scroller = screen.getByTestId("scroller");

  setLayout(scroller, { clientHeight: 100, scrollHeight: 300, scrollTop: 0 });
  fireEvent.scroll(scroller);
  expect(edges()).toBe("false,true");

  scroller.scrollTop = 100;
  fireEvent.scroll(scroller);
  expect(edges()).toBe("true,true");

  scroller.scrollTop = 200;
  fireEvent.scroll(scroller);
  expect(edges()).toBe("true,false");
});

test("no arrows when everything fits", () => {
  render(<Probe />);
  const scroller = screen.getByTestId("scroller");

  setLayout(scroller, { clientHeight: 300, scrollHeight: 300, scrollTop: 0 });
  fireEvent.scroll(scroller);

  expect(edges()).toBe("false,false");
});

test("scrollByPage scrolls 80% of the visible height", () => {
  render(<Probe />);
  const scroller = screen.getByTestId("scroller");
  setLayout(scroller, { clientHeight: 100, scrollHeight: 300, scrollTop: 0 });
  scroller.scrollBy = jest.fn();

  fireEvent.click(screen.getByText("down"));

  expect(scroller.scrollBy).toHaveBeenCalledWith({
    top: 80,
    behavior: "smooth",
  });
});
