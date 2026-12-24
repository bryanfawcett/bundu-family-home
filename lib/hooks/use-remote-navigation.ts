import { useEffect, type RefObject } from "react";

const CONTROLS = "button:not([disabled]), input:not([disabled]), a[href]";

/** A row is either one control or a wrapper around several. */
const controlsIn = (row: HTMLElement) =>
  row.matches(CONTROLS)
    ? [row]
    : Array.from(row.querySelectorAll<HTMLElement>(CONTROLS));

/** Left and right belong to the text until the cursor reaches its edge. */
function isEditingText(control: Element | null, step: number) {
  if (!(control instanceof HTMLInputElement)) return false;
  const edge = step < 0 ? 0 : control.value.length;
  return control.selectionStart !== edge || control.selectionEnd !== edge;
}

/**
 * Moves focus the way a TV remote or arrow keys expect: up and down between
 * the elements marked `data-remote-row`, left and right inside one. Returns
 * false when the key is not its to handle.
 */
export function moveFocus(panel: HTMLElement, key: string): boolean {
  const rows = Array.from(
    panel.querySelectorAll<HTMLElement>("[data-remote-row]"),
  );
  const active = document.activeElement;
  const row = rows.findIndex((candidate) => candidate.contains(active));

  if (key === "ArrowUp" || key === "ArrowDown") {
    const step = key === "ArrowUp" ? -1 : 1;
    const next = row < 0 ? 0 : row + step;
    const target = rows[Math.min(Math.max(next, 0), rows.length - 1)];
    if (target && target !== rows[row]) {
      // Land on the chosen option of a group, not always on its first one.
      const chosen = target.querySelector<HTMLElement>('[aria-pressed="true"]');
      (chosen ?? controlsIn(target)[0])?.focus();
    }
    return true;
  }

  if (key === "ArrowLeft" || key === "ArrowRight") {
    const step = key === "ArrowLeft" ? -1 : 1;
    if (row < 0) return true;
    if (isEditingText(active, step)) return false;
    const controls = controlsIn(rows[row]);
    controls[controls.indexOf(active as HTMLElement) + step]?.focus();
    return true;
  }

  return false;
}

/** Keeps arrow keys inside a panel for as long as it is open. */
export function useRemoteNavigation(panelRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (panelRef.current && moveFocus(panelRef.current, event.key)) {
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [panelRef]);
}
