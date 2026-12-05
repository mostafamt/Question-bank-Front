import React from "react";
import { SCROLL_PAGE_NAV } from "../constants";

const LINE_HEIGHT_PX = 16;

export const isAtTop = (el, tolerance = SCROLL_PAGE_NAV.EDGE_TOLERANCE) =>
  el.scrollTop <= tolerance;

export const isAtBottom = (el, tolerance = SCROLL_PAGE_NAV.EDGE_TOLERANCE) =>
  el.scrollTop + el.clientHeight >= el.scrollHeight - tolerance;

/** Wheel deltaY in pixels (Firefox may report lines or pages) */
export const normalizeWheelDelta = (event, pageHeight) => {
  if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT_PX;
  if (event.deltaMode === 2) return event.deltaY * pageHeight;
  return event.deltaY;
};

/**
 * Whether an element between `target` and `scroller` can still scroll in the
 * wheel's direction — then the wheel belongs to it, not to page navigation.
 */
export const hasNestedScroll = (target, scroller, deltaY) => {
  let el = target instanceof Element ? target : null;
  while (el && el !== scroller) {
    const { overflowY } = window.getComputedStyle(el);
    const scrollable =
      (overflowY === "auto" || overflowY === "scroll") &&
      el.scrollHeight > el.clientHeight;
    if (scrollable && (deltaY > 0 ? !isAtBottom(el) : !isAtTop(el))) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
};

/** Over a block playing inline: its wheel / swipes belong to the player */
const isOverInlinePlayer = (target) =>
  target instanceof Element && Boolean(target.closest("[data-inline-player]"));

/** Inside an element that takes touches for itself (e.g. Draw mode) */
const isTouchCaptured = (target, scroller) => {
  let el = target instanceof Element ? target : null;
  while (el && el !== scroller) {
    if (el.style?.touchAction === "none") return true;
    el = el.parentElement;
  }
  return false;
};

/**
 * Scroll past the bottom of the page to go to the next page, past the top to
 * go to the previous one.
 *
 * Reaching the edge alone does not change the page (the last lines must stay
 * readable): wheel movement past the edge is accumulated until it reaches
 * OVERSCROLL_THRESHOLD. On touch, a one-finger swipe that starts at the edge
 * and travels TOUCH_SWIPE_THRESHOLD changes the page. The next page opens at
 * its top, the previous one at its bottom.
 *
 * Ignored while a mouse button is held (drawing / resizing an area), with
 * Ctrl (zoom), for horizontal wheels, inside nested scrollable elements, over
 * a block playing inline and for multi-finger touches (pinch zoom).
 *
 * @param {Object} params
 * @param {React.RefObject<HTMLElement>} params.scrollRef - Scrolling editor element
 * @param {number} params.activePageIndex
 * @param {number} params.pageCount
 * @param {Function} params.changePage - Called with the new page index
 * @param {boolean} [params.enabled=true]
 */
const useScrollPageNavigation = ({
  scrollRef,
  activePageIndex,
  pageCount,
  changePage,
  enabled = true,
}) => {
  const latestRef = React.useRef({});
  // "top" | "bottom": where to put the scroll once the new page has rendered
  const pendingEdgeRef = React.useRef(null);

  React.useEffect(() => {
    latestRef.current = { activePageIndex, pageCount, changePage };
  });

  const applyPendingEdge = React.useCallback(() => {
    const scroller = scrollRef.current;
    const edge = pendingEdgeRef.current;
    if (!scroller || !edge) return;
    scroller.scrollTop = edge === "top" ? 0 : scroller.scrollHeight;
  }, [scrollRef]);

  React.useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !enabled) return undefined;

    let accumulated = 0;
    let lastWheelAt = 0;
    let cooldownUntil = 0;
    let touch = null;

    const go = (direction) => {
      const { activePageIndex: index, pageCount: count, changePage: change } =
        latestRef.current;
      const target = index + direction;
      if (target < 0 || target >= count) return false;
      pendingEdgeRef.current = direction > 0 ? "top" : "bottom";
      cooldownUntil = Date.now() + SCROLL_PAGE_NAV.PAGE_CHANGE_COOLDOWN_MS;
      accumulated = 0;
      change(target);
      return true;
    };

    const onWheel = (event) => {
      const now = Date.now();
      if (now < cooldownUntil) {
        accumulated = 0;
        return;
      }
      // The user has taken over the scroll position
      pendingEdgeRef.current = null;
      if (event.ctrlKey || event.buttons) return;
      if (isOverInlinePlayer(event.target)) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

      const deltaY = normalizeWheelDelta(event, scroller.clientHeight);
      if (!deltaY) return;
      if (hasNestedScroll(event.target, scroller, deltaY)) return;

      const atEdge = deltaY > 0 ? isAtBottom(scroller) : isAtTop(scroller);
      const sameDirection = Math.sign(deltaY) === Math.sign(accumulated);
      if (
        !atEdge ||
        (accumulated && !sameDirection) ||
        now - lastWheelAt > SCROLL_PAGE_NAV.ACCUMULATOR_RESET_MS
      ) {
        accumulated = 0;
      }
      lastWheelAt = now;
      if (!atEdge) return;

      accumulated += deltaY;
      if (Math.abs(accumulated) >= SCROLL_PAGE_NAV.OVERSCROLL_THRESHOLD) {
        go(accumulated > 0 ? 1 : -1);
      }
    };

    const onTouchStart = (event) => {
      if (Date.now() >= cooldownUntil) pendingEdgeRef.current = null;
      if (
        event.touches.length !== 1 ||
        isTouchCaptured(event.target, scroller) ||
        isOverInlinePlayer(event.target)
      ) {
        touch = null;
        return;
      }
      touch = {
        startY: event.touches[0].clientY,
        lastY: event.touches[0].clientY,
        atTop: isAtTop(scroller),
        atBottom: isAtBottom(scroller),
      };
    };

    const onTouchMove = (event) => {
      if (!touch) return;
      if (event.touches.length !== 1) {
        touch = null;
        return;
      }
      touch.lastY = event.touches[0].clientY;
    };

    const onTouchEnd = () => {
      if (!touch) return;
      const { startY, lastY, atTop, atBottom } = touch;
      touch = null;
      if (Date.now() < cooldownUntil) return;
      // Finger moving up scrolls down
      const travel = startY - lastY;
      if (Math.abs(travel) < SCROLL_PAGE_NAV.TOUCH_SWIPE_THRESHOLD) return;
      if (travel > 0 && atBottom && isAtBottom(scroller)) go(1);
      else if (travel < 0 && atTop && isAtTop(scroller)) go(-1);
    };

    // The new page's image changes the scroll height once it has loaded
    // (load events don't bubble, so listen in the capture phase)
    const onLoad = () => {
      applyPendingEdge();
      pendingEdgeRef.current = null;
    };

    scroller.addEventListener("wheel", onWheel, { passive: true });
    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchmove", onTouchMove, { passive: true });
    scroller.addEventListener("touchend", onTouchEnd);
    scroller.addEventListener("touchcancel", onTouchEnd);
    scroller.addEventListener("load", onLoad, true);

    return () => {
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchmove", onTouchMove);
      scroller.removeEventListener("touchend", onTouchEnd);
      scroller.removeEventListener("touchcancel", onTouchEnd);
      scroller.removeEventListener("load", onLoad, true);
    };
  }, [scrollRef, enabled, applyPendingEdge]);

  // Covers images that are already cached (no load event, or it fires
  // before this runs)
  React.useLayoutEffect(() => {
    applyPendingEdge();
  }, [activePageIndex, applyPendingEdge]);
};

export default useScrollPageNavigation;
