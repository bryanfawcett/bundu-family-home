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

/** The chosen option of a group, or its first control. */
function landingIn(place: HTMLElement) {
  const chosen = place.querySelector<HTMLElement>(
    '[aria-pressed="true"], [aria-current]',
  );
  return chosen ?? controlsIn(place)[0];
}

const COLUMN = "[data-remote-column]";
/** A column that nothing outside it leads into by going up or down. */
const isAlone = (column?: HTMLElement) =>
  column?.dataset.remoteColumn === "alone";
const GRID = "[data-remote-grid]";

/** Straight above or below, when both rows are in the same grid. */
function sameSpotIn(row: HTMLElement, target: HTMLElement, active: Element) {
  const grid = target.closest(GRID);
  if (!grid?.contains(row)) return undefined;
  const controls = controlsIn(target);
  const spot = controlsIn(row).indexOf(active as HTMLElement);
  return controls[Math.min(spot, controls.length - 1)];
}

/**
 * Moves focus the way a TV remote or arrow keys expect: up and down between
 * the elements marked `data-remote-row`, left and right inside one. Where
 * rows are inside a `data-remote-grid`, up and down keep to the same spot. Where a
 * page also has `data-remote-column`s, up and down stay in the column and left
 * and right cross to the next. Returns false when the key is not its to handle.
 */
export function moveFocus(panel: HTMLElement, key: string): boolean {
  const active = document.activeElement;
  const columns = Array.from(panel.querySelectorAll<HTMLElement>(COLUMN));
  const inColumn = columns.findIndex((column) => column.contains(active));
  const here = columns[inColumn] ?? columns.find((column) => !isAlone(column));
  const rows = Array.from(
    panel.querySelectorAll<HTMLElement>("[data-remote-row]"),
  ).filter((candidate) => {
    const column = candidate.closest(COLUMN);
    return column ? column === here : !isAlone(here);
  });
  const row = rows.findIndex((candidate) => candidate.contains(active));

  if (key === "ArrowUp" || key === "ArrowDown") {
    const step = key === "ArrowUp" ? -1 : 1;
    const next = row < 0 ? 0 : row + step;
    const target = rows[Math.min(Math.max(next, 0), rows.length - 1)];
    if (target && target !== rows[row]) {
      const spot = active && rows[row] && sameSpotIn(rows[row], target, active);
      (spot || landingIn(target))?.focus();
    }
    return true;
  }

  if (key === "ArrowLeft" || key === "ArrowRight") {
    const step = key === "ArrowLeft" ? -1 : 1;
    if (row < 0) return true;
    if (isEditingText(active, step)) return false;
    const controls = controlsIn(rows[row]);
    const beside = controls[controls.indexOf(active as HTMLElement) + step];
    const across = inColumn < 0 ? undefined : columns[inColumn + step];
    (beside ?? (across && landingIn(across)))?.focus();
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
