import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Family messages | Bundu Family Home",
  description: "How to write to your family, and what parents can control.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

const STEPS = "list-decimal space-y-3 pl-6";
const LIST = "list-disc space-y-3 pl-6";

export default function FamilyMessagesGuide() {
  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">Family messages</h1>
        <p>
          Write to your family from a phone or tablet. Everyone sees it straight
          away, on the TV too. Only people in your family can read it.
        </p>
      </header>

      <Section title="Put it on a phone or tablet">
        <ol className={STEPS}>
          <li>
            Open <strong>home.bundu.family/family</strong>. On an iPhone or iPad
            use Safari, and on Android use Chrome.
          </li>
          <li>
            Add it to the home screen. In Safari, press Share, then Add to Home
            Screen. In Chrome, open the menu, then press Add to Home screen.
          </li>
          <li>Open Family from the home screen.</li>
          <li>
            Press <strong>Sign in on this device</strong> and sign in with the
            family account that belongs to the person using it. Then come back
            to the app.
          </li>
          <li>Type the name your family calls you.</li>
          <li>
            The first time, a parent lets you in from their own phone. The page
            then opens by itself.
          </li>
        </ol>
      </Section>

      <Section title="Chat or board?">
        <ul className={LIST}>
          <li>
            <strong>Chat</strong> is for talking to each other.
          </li>
          <li>
            <strong>Board</strong> is for things everyone should see, such as
            who is visiting on Saturday. The newest one stays on the TV.
          </li>
        </ul>
      </Section>

      <Section title="On the TV">
        <p>
          The display shows your family around a campfire, with the latest
          messages and notices. To read more, press right on the remote to reach
          Family messages, then OK. Up and down scroll. OK or Back returns to
          the display. To hide the campfire on the display, open settings and
          turn off Family Campfire.
        </p>
      </Section>

      <Section title="For parents">
        <ul className={LIST}>
          <li>
            Give each child their own account. A device signed in as you writes
            as you.
          </li>
          <li>Press Remove under any message to take it down for everyone.</li>
          <li>
            Under People, you can turn writing off for someone. They can still
            read.
          </li>
          <li>
            The first parent to type their name starts the family&apos;s circle.
            The other parents join by themselves once that parent has the app
            open.
          </li>
          <li>
            Nobody else can join on their own. Add them to your family, then
            open People and press Let in.
          </li>
        </ul>
      </Section>
    </main>
  );
}
