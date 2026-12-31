"use client";

import { useEffect, useRef } from "react";

interface Turnstile {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
      "timeout-callback": () => void;
    },
  ) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

export function TurnstileCheck({
  siteKey,
  onToken,
  onError,
  reset,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  onError: () => void;
  reset: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const callbacks = useRef({ onToken, onError });
  useEffect(() => {
    callbacks.current = { onToken, onError };
  });
  useEffect(() => {
    const render = () => {
      if (!window.turnstile || !container.current || widget.current) return;
      widget.current = window.turnstile.render(container.current, {
        sitekey: siteKey,
        action: "feedback",
        size: "flexible",
        callback: (token) => callbacks.current.onToken(token),
        "expired-callback": () => {
          callbacks.current.onToken("");
          if (widget.current) window.turnstile?.reset(widget.current);
        },
        "timeout-callback": () => {
          callbacks.current.onToken("");
          callbacks.current.onError();
        },
        "error-callback": () => {
          callbacks.current.onToken("");
          callbacks.current.onError();
        },
      });
    };
    const failed = () => callbacks.current.onError();
    let script = document.querySelector<HTMLScriptElement>(
      "script[data-support-turnstile]",
    );
    if (!script) {
      script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.dataset.supportTurnstile = "true";
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    script.addEventListener("error", failed);
    render();
    return () => {
      script.removeEventListener("load", render);
      script.removeEventListener("error", failed);
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [siteKey]);
  useEffect(() => {
    if (reset && widget.current) window.turnstile?.reset(widget.current);
  }, [reset]);
  return <div ref={container} aria-label="Submission verification" />;
}
