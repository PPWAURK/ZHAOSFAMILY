import { useEffect } from "react";
import type { RefObject } from "react";

/** Calls onDismiss when a pointer press lands outside the referenced element. */
export function useDismissOnOutsidePress(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onDismiss: () => void,
): void {
  useEffect(() => {
    if (!active) return undefined;
    function handle(event: MouseEvent): void {
      if (ref.current && !ref.current.contains(event.target as Node)) onDismiss();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [ref, active, onDismiss]);
}
