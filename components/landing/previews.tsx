import type { ReactNode } from "react";
import { Flame, Pin, Video } from "@/components/ui/icons";
import { Scenery } from "@/components/themes/scenery";
import { cn } from "@/lib/utils";

/*
 * Small drawings of the app, made of its own colours and scenes. The people are
 * nobody's: Gogo is any grandmother, Tete any aunt and Sekuru any grandfather.
 */

/** For the eyes only: the words beside each drawing say what it shows. */
function Drawing({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "h-64 select-none overflow-hidden border-b border-border bg-muted max-[24rem]:h-76 md:max-lg:h-76",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Bubble({
  from,
  className,
  children,
}: {
  /** Left out on your own messages. */
  from?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "w-fit max-w-[85%] rounded-[17px] px-4 py-2 leading-snug",
        from
          ? "border border-border bg-background"
          : "ml-auto bg-primary text-primary-foreground",
        className,
      )}
    >
      {from && (
        <span className="block text-sm font-semibold text-primary">{from}</span>
      )}
      {children}
    </p>
  );
}

export function ChatPreview() {
  return (
    <Drawing className="flex flex-col justify-center gap-2.5 px-5">
      <Bubble from="Tete">Who is bringing the drum? 🥁</Bubble>
      <Bubble>I am! And the mangoes</Bubble>
      <Bubble from="Gogo">The fire is lit. Drive slowly ❤️</Bubble>
    </Drawing>
  );
}

const FACES = [
  ["G", "bg-tanzanite"],
  ["T", "bg-malachite"],
  ["S", "bg-cobalt"],
  ["M", "bg-terracotta"],
];

export function CallPreview() {
  return (
    <Drawing className="grid grid-cols-2 gap-2 bg-stone-950 p-3">
      {FACES.map(([letter, colour]) => (
        <span
          key={letter}
          className="flex items-center justify-center rounded-[14px] bg-stone-800"
        >
          <span
            className={cn(
              "flex size-14 items-center justify-center rounded-full font-serif text-2xl font-semibold text-white",
              colour,
            )}
          >
            {letter}
          </span>
        </span>
      ))}
    </Drawing>
  );
}

const SWITCHES = ["Write messages", "Send photos"];

export function ParentPreview() {
  return (
    <Drawing className="flex flex-col justify-center gap-2.5 px-5">
      {SWITCHES.map((label, i) => (
        <span
          key={label}
          className="flex min-h-14 items-center justify-between gap-3 rounded-[14px] border border-border bg-background px-4 font-medium"
        >
          {label}
          <span
            className={cn(
              "flex h-7 w-12 items-center rounded-full p-1",
              i === 0 ? "justify-end bg-primary" : "bg-control-border",
            )}
          >
            <span className="size-5 rounded-full bg-background" />
          </span>
        </span>
      ))}
      <span className="flex min-h-14 items-center rounded-[14px] border border-border bg-background px-4 font-medium text-destructive">
        Remove this message
      </span>
    </Drawing>
  );
}

const TV_PANEL =
  "rounded-[1.4cqw] bg-display-panel p-[2.2cqw] text-white drop-shadow-lg";

/** The family's TV, sized from its own width so that it is right at any size. */
export function TvPreview() {
  return (
    <div
      aria-hidden="true"
      className="select-none [container-type:inline-size]"
    >
      <div className="rounded-[2.4cqw] bg-stone-950 p-[1.3cqw] shadow-2xl">
        <div className="relative aspect-video overflow-hidden rounded-[1.4cqw]">
          <Scenery place="savanna">
            <div className="absolute inset-[3cqw] flex items-start justify-between gap-[3cqw]">
              <div className={TV_PANEL}>
                <p className="text-[9cqw] font-light leading-none tabular-nums">
                  10:10
                </p>
                <p className="mt-[1cqw] text-[2.6cqw] font-medium text-display-muted">
                  Friday
                </p>
              </div>
              <div className={cn(TV_PANEL, "w-[46cqw] space-y-[1.4cqw]")}>
                <p className="flex items-center gap-[1cqw] text-[2.6cqw] font-semibold text-display-accent">
                  <Flame className="size-[3.4cqw] fill-current" />
                  Family campfire
                </p>
                <p className="flex items-center gap-[1cqw] rounded-[1cqw] bg-white/10 px-[1.4cqw] py-[0.9cqw] text-[2.4cqw] leading-snug">
                  <Pin className="size-[2.4cqw] shrink-0" />
                  Lunch is at one o’clock
                </p>
                <p className="text-[2.5cqw] leading-snug">
                  <strong className="font-semibold">Sekuru</strong>
                  <br />
                  Save me a place by the fire
                </p>
                <p className="flex items-center gap-[1cqw] text-[2.4cqw] font-semibold">
                  <Video className="size-[2.8cqw] shrink-0" />
                  Tete is on a call
                </p>
              </div>
            </div>
          </Scenery>
        </div>
      </div>
      <div className="mx-auto h-[1.6cqw] w-[24cqw] rounded-b-[1.6cqw] bg-stone-800" />
    </div>
  );
}
