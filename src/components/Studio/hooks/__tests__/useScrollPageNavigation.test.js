import { renderHook } from "@testing-library/react";
import useScrollPageNavigation from "../useScrollPageNavigation";
import { SCROLL_PAGE_NAV } from "../../constants";

const wheel = (target, deltaY, init = {}) => {
  const event = new WheelEvent("wheel", {
    deltaY,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
};

const fireTouch = (target, type, touches) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "touches", { value: touches });
  target.dispatchEvent(event);
};

const setup = ({ activePageIndex = 1, pageCount = 3, scrollTop = 0 } = {}) => {
  const scroller = document.createElement("div");
  const content = document.createElement("div");
  scroller.appendChild(content);
  document.body.appendChild(scroller);
  Object.defineProperty(scroller, "clientHeight", { value: 500 });
  Object.defineProperty(scroller, "scrollHeight", { value: 1000 });
  scroller.scrollTop = scrollTop;

  const changePage = jest.fn();
  const utils = renderHook((props) => useScrollPageNavigation(props), {
    initialProps: {
      scrollRef: { current: scroller },
      activePageIndex,
      pageCount,
      changePage,
      enabled: true,
    },
  });
  return { scroller, content, changePage, ...utils };
};

describe("useScrollPageNavigation", () => {
  let now;
  beforeEach(() => {
    now = 1000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("goes to the next page after scrolling past the bottom", () => {
    const { scroller, changePage } = setup({ scrollTop: 500 });
    wheel(scroller, 100);
    expect(changePage).not.toHaveBeenCalled();
    now += 50;
    wheel(scroller, 100);
    expect(changePage).toHaveBeenCalledWith(2);
  });

  it("goes to the previous page after scrolling past the top", () => {
    const { scroller, changePage } = setup({ scrollTop: 0 });
    wheel(scroller, -SCROLL_PAGE_NAV.OVERSCROLL_THRESHOLD);
    expect(changePage).toHaveBeenCalledWith(0);
  });

  it("does nothing away from the edges", () => {
    const { scroller, changePage } = setup({ scrollTop: 200 });
    wheel(scroller, 1000);
    wheel(scroller, -1000);
    expect(changePage).not.toHaveBeenCalled();
  });

  it("stays on the first and last pages", () => {
    const first = setup({ activePageIndex: 0, scrollTop: 0 });
    wheel(first.scroller, -500);
    expect(first.changePage).not.toHaveBeenCalled();

    const last = setup({ activePageIndex: 2, scrollTop: 500 });
    wheel(last.scroller, 500);
    expect(last.changePage).not.toHaveBeenCalled();
  });

  it("ignores ctrl + wheel and a held mouse button", () => {
    const { scroller, changePage } = setup({ scrollTop: 500 });
    wheel(scroller, 500, { ctrlKey: true });
    wheel(scroller, 500, { buttons: 1 });
    expect(changePage).not.toHaveBeenCalled();
  });

  it("does not skip pages during the cooldown", () => {
    const { scroller, changePage } = setup({ scrollTop: 500 });
    wheel(scroller, 500);
    now += 100;
    wheel(scroller, 500);
    expect(changePage).toHaveBeenCalledTimes(1);
  });

  it("resets the accumulator after a pause", () => {
    const { scroller, changePage } = setup({ scrollTop: 500 });
    wheel(scroller, 100);
    now += SCROLL_PAGE_NAV.ACCUMULATOR_RESET_MS + 1;
    wheel(scroller, 100);
    expect(changePage).not.toHaveBeenCalled();
  });

  it("does nothing when disabled", () => {
    const { scroller, changePage, rerender } = setup({ scrollTop: 500 });
    rerender({
      scrollRef: { current: scroller },
      activePageIndex: 1,
      pageCount: 3,
      changePage,
      enabled: false,
    });
    wheel(scroller, 500);
    expect(changePage).not.toHaveBeenCalled();
  });

  it("opens the previous page scrolled to the bottom", () => {
    const { scroller, changePage, rerender } = setup({ scrollTop: 0 });
    wheel(scroller, -500);
    expect(changePage).toHaveBeenCalledWith(0);
    rerender({
      scrollRef: { current: scroller },
      activePageIndex: 0,
      pageCount: 3,
      changePage,
      enabled: true,
    });
    expect(scroller.scrollTop).toBe(1000);
  });

  it("changes page with a one-finger swipe that starts at the edge", () => {
    const { scroller, changePage } = setup({ scrollTop: 500 });
    fireTouch(scroller, "touchstart", [{ clientY: 400 }]);
    fireTouch(scroller, "touchmove", [{ clientY: 200 }]);
    fireTouch(scroller, "touchend", []);
    expect(changePage).toHaveBeenCalledWith(2);
  });

  it("ignores swipes inside an element that captures touches", () => {
    const { content, changePage } = setup({ scrollTop: 500 });
    content.style.touchAction = "none";
    fireTouch(content, "touchstart", [{ clientY: 400 }]);
    fireTouch(content, "touchmove", [{ clientY: 200 }]);
    fireTouch(content, "touchend", []);
    expect(changePage).not.toHaveBeenCalled();
  });
});
