"use client";

import { useClock } from "@/lib/hooks/use-clock";
import { countdownAt, newYearAt, sleepsToNewYear } from "@/lib/new-year";

const GREETINGS = [
  { lang: "sn", text: "Goredzva rakanaka" },
  { lang: "nd", text: "Umnyaka omutsha omuhle" },
];

const sleepsAt = (now: Date) => {
  const sleeps = sleepsToNewYear(now);
  return `${sleeps} ${sleeps === 1 ? "sleep" : "sleeps"} to ${newYearAt(now).year}`;
};

const greetingYear = (now: Date) => {
  const { kind, year } = newYearAt(now);
  return kind === "greeting" ? year : 0;
};

/** The big countdown in the sky, then the greeting from midnight. */
export function NewYearCountdown() {
  const year = useClock(greetingYear);
  if (year === null) return null;

  return (
    <div className="new-year-sky @container w-full text-center">
      {year ? <Greeting year={year} /> : <Remaining />}
    </div>
  );
}

function Remaining() {
  const [value, label] = (
    useClock((now) => Object.values(countdownAt(now)).join("|")) ?? "|"
  ).split("|");
  const sleeps = useClock(sleepsAt);
  return (
    <>
      {/* Screen readers get the sleeps, not a change each second. */}
      <p className="sr-only">{sleeps}</p>
      <div aria-hidden="true">
        <p
          className={`font-light leading-none tracking-tight text-white tabular-nums ${value.length > 3 ? "text-[min(9rem,21cqi)]" : "text-[min(10rem,30cqi)]"}`}
        >
          {value}
        </p>
        <p className="mt-1 text-[min(2.5rem,8cqi)] font-semibold leading-tight text-display-accent">
          {label}
        </p>
      </div>
    </>
  );
}

function Greeting({ year }: { year: number }) {
  return (
    <>
      <p className="new-year-greeting text-[min(3.25rem,10cqi)] font-semibold leading-tight text-display-accent">
        Happy New Year
      </p>
      <p className="text-[min(8rem,24cqi)] font-light leading-none tracking-tight text-white tabular-nums">
        {year}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-x-6 text-[max(1.125rem,min(1.75rem,4cqi))] leading-tight text-white">
        {GREETINGS.map(({ lang, text }) => (
          <p key={lang} lang={lang}>
            {text}
          </p>
        ))}
      </div>
    </>
  );
}

/** Upright phones have no middle column, so it goes under the clock there. */
export function NewYearCountdownOnPhone() {
  return (
    <div className="mt-4 rounded-3xl bg-display-panel p-5 md:hidden landscape:hidden">
      <NewYearCountdown />
    </div>
  );
}
