import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Family messages | Bundu Family",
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
const LINK = "font-semibold text-tanzanite underline";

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
        <p>
          In the phone and tablet app, press <strong>Family</strong> and type
          the name your family calls you. The{" "}
          <Link href="/help/getting-started" className={LINK}>
            start guide
          </Link>{" "}
          shows how to get the app. Without it, use the browser:
        </p>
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
            Press <strong>Sign in</strong>, and sign in with the family account
            that belongs to the person using it. You come straight back.
          </li>
          <li>Type the name your family calls you.</li>
        </ol>
      </Section>

      <Section title="Chat or board?">
        <ul className={LIST}>
          <li>
            <strong>Chat</strong> is for talking to each other.
          </li>
          <li>
            <strong>Board</strong> is for things everyone should see, such as
            who is visiting on Saturday. The newest one stays above the chat and
            on the TV.
          </li>
          <li>
            A phone shows one at a time. A tablet or computer shows both, side
            by side.
          </li>
          <li>
            The camera button starts the family call. When someone is on it, a
            bar above the chat says who, and <strong>Join</strong> takes you
            there.
          </li>
        </ul>
      </Section>

      <Section title="Answer, react or report">
        <p>
          Press a message to choose what to do with it. With a keyboard, move to
          the message and press <strong>Options</strong>.
        </p>
        <ul className={LIST}>
          <li>
            <strong>Reply</strong> shows the message above your answer, so that
            everyone knows what it is about.
          </li>
          <li>
            Pick a <strong>picture</strong>, such as a heart, to react. You have
            one for each message. Press it again to take it back.
          </li>
          <li>
            <strong>Remove</strong> takes your own message away for everyone.
          </li>
          <li>
            <strong>Report</strong> asks your family&apos;s parents to look at
            it. You won&apos;t see the message any more, and whoever wrote it
            isn&apos;t told. If it is about a parent, talk to another grown-up
            you trust, or{" "}
            <Link href="/support" className={LINK}>
              write to us
            </Link>
            .
          </li>
        </ul>
        <p>
          Under your newest message you can see who has had it on their screen.
          Others see the same about you, and when you are writing.
        </p>
      </Section>

      <Section title="Who is in">
        <p>
          Press your family&apos;s name at the top to see who has joined, which
          account you are signed in with, and whether you are a parent. Before
          you are in, the Family page shows the same, and what happens next.
        </p>
      </Section>

      <Section title="On the TV">
        <p>
          The display shows your family around a campfire, with the latest
          messages and notices. To read more, press right on the remote to reach
          Family messages, then OK. Up and down scroll. OK or Back returns to
          the display. Any TV signed in with an account in your family shows
          them, and nobody has to type a name on it. To hide the campfire on the
          display, open settings and turn off Family Campfire.
        </p>
      </Section>

      <Section title="For parents">
        <ul className={LIST}>
          <li>
            Give each child their own account. A device signed in as you writes
            as you.
          </li>
          <li>
            To take a message down for everyone, press it, then press Remove.
            Everyone can do this with their own messages.
          </li>
          <li>
            Press your family&apos;s name at the top to turn writing off for
            someone. They can still read.
          </li>
          <li>
            When someone reports a message, a yellow bar above the chat takes
            you to it. Remove it for everyone, or leave it. You aren&apos;t told
            about reports on your own messages.
          </li>
          <li>
            A parent goes first. When you type your name, the family&apos;s
            circle starts.
          </li>
          <li>
            Everyone who belongs to your family&apos;s account can join, and
            nobody else. So only add people you know. Someone you take out of
            the family can no longer read or write.
          </li>
        </ul>
      </Section>
    </main>
  );
}
