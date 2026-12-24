import { useCallback, useRef, useSyncExternalStore } from "react";

const subscribe = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/**
 * The part of a page that its address names after the #, so that a link to it
 * and the Back button both work. Other parts, such as the one behind "Skip to
 * content", leave the page as it is. Empty until the browser has the page.
 */
export function useAddressPart<Part extends string>(parts: readonly Part[]) {
  const named = useRef<Part | "">("");
  const read = useCallback(() => {
    const part = window.location.hash.slice(1);
    if (!part || parts.includes(part as Part)) named.current = part as Part;
    return named.current;
  }, [parts]);
  return useSyncExternalStore(subscribe, read, () => "" as const);
}

export function goToPart(part: string) {
  window.location.hash = part;
}
