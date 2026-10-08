// Wall mode's island script (mukoko-home#30, decision H1): the only client
// script Mukoko Home ships. Bundled by Astro to a file under /_assets/ and
// allowed by `script-src 'self'`; never inline.
//
// - Keeps the screen awake (Screen Wake Lock API), and takes the lock again
//   when the page becomes visible (the browser drops it when hidden).
// - Shows the time, and re-reads the BFF's status every refresh interval.
//   A failed read never clears the screen: it only marks it degraded.

const root = document.getElementById("wall");

function minutes(el: HTMLElement): void {
  el.textContent = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function wakeLock(): Promise<void> {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {
    // Not allowed (battery saver, no permission): the wall still works.
  }
}

async function refresh(el: HTMLElement, url: string): Promise<void> {
  try {
    const r = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    const body: unknown = r.ok ? await r.json() : null;
    const ok =
      typeof body === "object" &&
      body !== null &&
      "status" in body &&
      body.status === "ok";
    el.dataset.upstream = ok ? "ok" : "degraded";
  } catch {
    el.dataset.upstream = "degraded";
  }
}

if (root) {
  const seconds = Number(root.dataset.refreshSeconds);
  const every = Number.isFinite(seconds) && seconds >= 60 ? seconds : 300;
  const url = root.dataset.statusUrl || "/api/status";
  const clock = root.querySelector<HTMLElement>("[data-clock]");
  if (clock) {
    minutes(clock);
    setInterval(() => minutes(clock), 15_000);
  }
  void wakeLock();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void wakeLock();
  });
  void refresh(root, url);
  setInterval(() => void refresh(root, url), every * 1000);
}
