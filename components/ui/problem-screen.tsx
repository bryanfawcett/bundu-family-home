"use client";

import { useEffect, useRef } from "react";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { tellTvAppReady } from "@/lib/signage/tv-app";

type Action = { label: string } & (
  | { href: string; onSelect?: never }
  | { onSelect: () => void; href?: never }
);

const ACTION =
  "inline-flex min-h-14 items-center rounded-full bg-stone-50 px-[5vmin] text-[clamp(1.125rem,3.4vmin,3rem)] font-semibold text-stone-950 outline-none focus:ring-4 focus:ring-display-ring focus:ring-offset-4 focus:ring-offset-page-auth";

/**
 * The whole screen when something went wrong. The first action holds the focus
 * and the arrow keys reach the rest, because a TV has no pointer.
 */
export function ProblemScreen({
  title,
  detail,
  actions,
}: {
  title: string;
  detail: string;
  actions: Action[];
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLElement>(null);
  useRemoteNavigation(screenRef);

  useEffect(tellTvAppReady, []);
  useEffect(() => {
    rowRef.current?.querySelector<HTMLElement>("a, button")?.focus();
  }, []);

  return (
    <main
      id="main-content"
      ref={screenRef}
      className="flex min-h-screen items-center justify-center bg-page-auth px-[5vw] py-[5vmin] text-stone-50"
    >
      <div role="alert" className="max-w-[75vmax] text-center">
        <h1 className="text-[clamp(2rem,7vmin,6rem)] leading-tight">{title}</h1>
        <p className="mt-[3vmin] text-[clamp(1.125rem,3.4vmin,3rem)] leading-normal">
          {detail}
        </p>
        <div
          ref={rowRef}
          data-remote-row
          className="mt-10 flex flex-wrap justify-center gap-6"
        >
          {actions.map(({ label, href, onSelect }) =>
            href ? (
              <a key={label} href={href} className={ACTION}>
                {label}
              </a>
            ) : (
              <button
                key={label}
                type="button"
                onClick={onSelect}
                className={ACTION}
              >
                {label}
              </button>
            ),
          )}
        </div>
      </div>
    </main>
  );
}
