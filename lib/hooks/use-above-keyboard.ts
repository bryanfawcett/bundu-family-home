import { useEffect, type RefObject } from "react";

/** Smaller changes than this are the browser's own bars, not a keyboard. */
const KEYBOARD_PX = 120;

/**
 * Keeps a full-height page in the part of the screen that the keyboard leaves
 * free. An iPhone lays the keyboard over the page, which would push the top of
 * the page out of sight.
 */
export function useAboveKeyboard(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      const page = ref.current;
      if (!page) return;
      const covered =
        view.scale === 1 && window.innerHeight - view.height > KEYBOARD_PX;
      page.style.height = covered ? `${view.height}px` : "";
      page.style.transform = covered ? `translateY(${view.offsetTop}px)` : "";
    };
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [ref]);
}
