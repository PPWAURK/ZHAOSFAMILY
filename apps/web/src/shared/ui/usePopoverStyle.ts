import { useLayoutEffect, useState } from "react";
import type { CSSProperties, RefObject } from "react";

const GAP = 4;

/**
 * Fixed-position style for a popover anchored to `anchorRef`, so scroll
 * containers with `overflow` (tables, modals) cannot clip it. Flips above the
 * anchor when there is not enough room below, and closes on scroll/resize.
 */
export function usePopoverStyle(
  anchorRef: RefObject<HTMLElement | null>,
  open: boolean,
  estimatedHeight: number,
  onDismiss: () => void,
): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties>();

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !anchor) {
      setStyle(undefined);
      return undefined;
    }
    const rect = anchor.getBoundingClientRect();
    const roomBelow = window.innerHeight - rect.bottom;
    const openUp = roomBelow < estimatedHeight + GAP && rect.top > roomBelow;
    setStyle({
      position: "fixed",
      left: Math.max(GAP, Math.min(rect.left, window.innerWidth - rect.width - GAP)),
      minWidth: rect.width,
      ...(openUp
        ? { top: "auto", bottom: window.innerHeight - rect.top + GAP }
        : { top: rect.bottom + GAP }),
    });

    function handleScroll(event: Event): void {
      // Scrolling inside the popover itself (long option lists) must not close it.
      if (event.target instanceof Node && anchor?.parentElement?.contains(event.target)) return;
      onDismiss();
    }
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", onDismiss);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", onDismiss);
    };
  }, [anchorRef, open, estimatedHeight, onDismiss]);

  return style;
}
