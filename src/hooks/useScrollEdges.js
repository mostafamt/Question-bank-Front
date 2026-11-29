/**
 * @file useScrollEdges.js
 * @description Track whether a vertical scroll container can scroll further
 * up or down, and scroll it by about a page. Used for the "more tabs" arrows
 * in the collapsed BookColumn.
 */

import { useCallback, useEffect, useState } from "react";

// Ignore sub-pixel leftovers from zoom / fractional sizes
const EDGE_TOLERANCE_PX = 1;

/** Share of the visible height scrolled per click; the rest stays as context */
const PAGE_RATIO = 0.8;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * @returns {{
 *   ref: (element: HTMLElement|null) => void,
 *   canScrollUp: boolean,
 *   canScrollDown: boolean,
 *   scrollByPage: (direction: 1|-1) => void
 * }}
 *
 * @example
 * const { ref, canScrollUp, canScrollDown, scrollByPage } = useScrollEdges();
 * return <div ref={ref} style={{ overflowY: "auto" }}>…</div>;
 */
const useScrollEdges = () => {
  // Callback ref: the container mounts and unmounts (e.g. when a tab opens)
  const [element, setElement] = useState(null);
  const [edges, setEdges] = useState({ up: false, down: false });

  const update = useCallback(() => {
    if (!element) return;
    const { scrollTop, clientHeight, scrollHeight } = element;
    const up = scrollTop > EDGE_TOLERANCE_PX;
    const down = scrollTop + clientHeight < scrollHeight - EDGE_TOLERANCE_PX;
    setEdges((prev) =>
      prev.up === up && prev.down === down ? prev : { up, down }
    );
  }, [element]);

  useEffect(() => {
    if (!element) {
      setEdges({ up: false, down: false });
      return undefined;
    }

    update();
    element.addEventListener("scroll", update, { passive: true });

    // The container resizes with the window; its content when tabs are
    // added or removed, or the language changes the labels
    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update);
      observer.observe(element);
      Array.from(element.children).forEach((child) => observer.observe(child));
    }

    return () => {
      element.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [element, update]);

  const scrollByPage = useCallback(
    (direction) => {
      if (!element) return;
      element.scrollBy({
        top: direction * element.clientHeight * PAGE_RATIO,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    },
    [element]
  );

  return {
    ref: setElement,
    canScrollUp: edges.up,
    canScrollDown: edges.down,
    scrollByPage,
  };
};

export default useScrollEdges;
