import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-nav";
import {
  CallPreview,
  ChatPreview,
  ParentPreview,
  TvPreview,
} from "@/components/landing/previews";
import { Scenery } from "@/components/themes/scenery";
import {
  MessageCircle,
  Monitor,
  Palette,
  ShieldCheck,
  Video,
} from "@/components/ui/icons";
import { BUTTON, LINK, RING } from "@/components/ui/styles";
import { SIGN_IN_PATH } from "@/lib/auth/paths";
import { siteConfig } from "@/lib/data/site";
import { cn } from "@/lib/utils";

/*
 * What someone sees at home.bundu.family before signing in. The layout follows
 * the page parts of @bundu/ui 1.2.0 (Hero, Section, SectionHeader, Card), which
 * are for Astro sites. TODO(mzizi): use them once they exist for React.
 */

const CONTAINER = "mx-auto w-full max-w-[76rem] px-[21px] sm:px-7 lg:px-10";

const INSIDE = [
  {
    icon: MessageCircle,
    title: "Write",
    text: "A family chat, and a board for the things nobody should miss.",
  },
  {
    icon: Video,
    title: "Call",
    text: "Video calls from any phone or tablet, with everyone at once.",
  },
  {
    icon: Monitor,
    title: "Watch together",
    text: "The TV shows the messages, the faces, the time and the weather.",
  },
  {
    icon: Palette,
    title: "Make it yours",
    text: "Moving scenes that follow the sun, or one your family made.",
  },
];

const PEOPLE = [
  {
    picture: <ChatPreview />,
    title: "Cousins who live far apart",
    text: "One place to share a joke, answer it, and plan the next visit. Only people in the family can open it or join in.",
  },
  {
    picture: <CallPreview />,
    title: "Grandparents at home",
    text: "Everyone’s faces come up large on the TV during a call, and the family’s messages are there to read from the sofa.",
  },
  {
    picture: <ParentPreview />,
    title: "Parents who want it calm",
    text: "Parents choose who can write and who can send photos, and can remove any message.",
  },
];

function SectionHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {eyebrow}
      </p>
      <h2 className="font-serif! mt-3 text-balance text-[clamp(1.875rem,4vw,2.75rem)] font-semibold leading-tight">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Hero() {
  return (
    <section
      data-mode="dark"
      className="mzizi-page relative isolate min-h-[max(100svh,40rem)] bg-page-auth text-stone-50 max-[24rem]:min-h-[47rem]"
    >
      <Scenery place="campfire" className="-z-10">
        <div className="absolute inset-0 bg-linear-to-b from-(--night) from-15% via-(--night)/65 via-45% to-transparent to-70%" />
      </Scenery>
      <div
        className={cn(
          CONTAINER,
          "flex flex-col items-center pt-[calc(env(safe-area-inset-top)+min(15svh,9rem))] text-center",
        )}
      >
        <h1 className="font-serif! max-w-[17ch] text-balance text-[clamp(2.375rem,min(6vw,9svh),4.75rem)] font-semibold leading-[1.1]">
          The whole family, around one fire
        </h1>
        <p className="mt-5 max-w-[38rem] text-balance text-[clamp(1.0625rem,2vw,1.375rem)] leading-relaxed">
          Bundu Family is a private home for one family. Write, call and be
          together, on your phone, your tablet and the TV.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <a
            href={SIGN_IN_PATH}
            className={cn(BUTTON.primary, "min-h-14 px-8 text-lg")}
          >
            Sign in
          </a>
          <a
            href="#inside"
            className={cn(
              "inline-flex min-h-14 items-center rounded-full px-5 text-lg font-semibold underline-offset-4 hover:underline max-[24rem]:hidden",
              RING,
            )}
          >
            See what is inside
          </a>
        </div>
      </div>
    </section>
  );
}

function Inside() {
  return (
    <section
      id="inside"
      aria-label="What is inside"
      className="border-b border-border bg-card"
    >
      <ul
        className={cn(
          CONTAINER,
          "grid gap-x-8 gap-y-7 py-9 sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        {INSIDE.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3.5">
            <Icon
              className="mt-0.5 size-6 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-pretty leading-normal text-muted-foreground">
                {text}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OnTheTv() {
  return (
    <section
      className={cn(
        CONTAINER,
        // Nothing moves in the scene until it is in view.
        "[contain-intrinsic-size:auto_42rem] [content-visibility:auto]",
        "grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-14",
      )}
    >
      <SectionHeader eyebrow="On the TV" title="The TV becomes the fireplace">
        <p className="mt-4 text-pretty leading-relaxed text-muted-foreground">
          Leave it on, and it shows what the family is saying over a scene from
          home. The sun rises and sets there when it does outside your window.
          Everything works with the TV’s own remote.
        </p>
      </SectionHeader>
      <TvPreview />
    </section>
  );
}

function WhoItHelps() {
  return (
    <section className="border-y border-border bg-card">
      <div className={cn(CONTAINER, "py-16 md:py-24")}>
        <SectionHeader
          eyebrow="Who it is for"
          title="Made for children, parents and grandparents"
        />
        <ul className="mt-9 grid gap-5 md:grid-cols-3">
          {PEOPLE.map(({ picture, title, text }) => (
            <li
              key={title}
              className="overflow-hidden rounded-[14px] border border-border bg-background"
            >
              {picture}
              <div className="p-5">
                <h3 className="font-serif! text-xl font-semibold leading-snug">
                  {title}
                </h3>
                <p className="mt-2 text-pretty leading-relaxed text-muted-foreground">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Private() {
  return (
    <section className={cn(CONTAINER, "py-16 md:py-24")}>
      <div className="flex flex-col gap-7 rounded-[28px] bg-primary p-7 text-primary-foreground sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:gap-14">
        <div className="max-w-2xl">
          <ShieldCheck className="size-9" aria-hidden="true" />
          <h2 className="font-serif! mt-4 text-balance text-[clamp(1.75rem,3.5vw,2.5rem)] font-semibold leading-tight">
            Only your family gets in
          </h2>
          <p className="mt-3 text-pretty leading-relaxed">
            You can’t join by yourself. A parent in the family asks us to add
            your email address, and then you sign in with it. There are no ads
            and no tracking, and calls are never recorded.{" "}
            <Link
              href="/privacy"
              className="font-semibold underline underline-offset-4 outline-none focus-visible:ring-4 focus-visible:ring-primary-foreground"
            >
              How we keep it private
            </Link>
          </p>
        </div>
        <a
          href={SIGN_IN_PATH}
          className={cn(
            BUTTON.primary,
            "min-h-14 shrink-0 bg-background px-8 text-lg text-foreground focus-visible:ring-primary-foreground focus-visible:ring-offset-primary",
          )}
        >
          Sign in
        </a>
      </div>
    </section>
  );
}

const FOOTER = [
  ["Help", "/help"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Write to us", "/support"],
];

export function LandingPage() {
  return (
    <div className="mzizi-page min-h-screen bg-background text-[1.0625rem] text-foreground">
      <AppHeader
        signedOut
        signInHref={SIGN_IN_PATH}
        clear
        dark
        className="absolute inset-x-0"
      />
      <main id="main-content">
        <Hero />
        <Inside />
        <OnTheTv />
        <WhoItHelps />
        <Private />
      </main>
      <footer className="border-t border-border">
        <div
          className={cn(
            CONTAINER,
            "flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-7",
          )}
        >
          <nav aria-label="More" className="flex flex-wrap gap-x-6">
            {FOOTER.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className={cn(LINK, "flex min-h-12 items-center", RING)}
              >
                {label}
              </Link>
            ))}
          </nav>
          <p className="text-muted-foreground">
            {siteConfig.legalName} runs Bundu Family.
          </p>
        </div>
      </footer>
    </div>
  );
}
