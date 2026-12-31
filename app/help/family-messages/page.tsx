import type { Metadata } from "next";
import Link from "next/link";
import { InAppleApp } from "@/components/layout/in-apple-app";
import { ReadingPage, Section } from "@/components/layout/reading-page";
import { LINK, LIST, STEPS } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Family messages | Bundu Family",
  description: "How to write to your family, and what parents can control.",
};

export default function FamilyMessagesGuide() {
  return (
    <ReadingPage
      title="Family messages"
      signedOut
      intro={
        <p>
          Write to your family from a phone or tablet. Everyone sees it straight
          away, on the TV too. Only people in your family can read it.
        </p>
      }
    >
      <Section title="Put it on a phone or tablet">
        <p>
          In the phone and tablet app, press <strong>Family</strong>. It knows
          your name from the other Mukoko apps, or asks for it. The{" "}
          <Link href="/help/getting-started" className={LINK}>
            start guide
          </Link>{" "}
          shows how to get the app. Without it, use the browser:
        </p>
        <ol className={STEPS}>
          <li>
            Open <strong>home.bundu.family/family</strong>. On an iPhone or iPad
            use Safari<InAppleApp>, and on Android use Chrome</InAppleApp>.
          </li>
          <li>
            Add it to the home screen. In Safari, press Share, then Add to Home
            Screen.
            <InAppleApp>
              {" "}
              In Chrome, open the menu, then press Add to Home screen.
            </InAppleApp>
          </li>
          <li>Open Family from the home screen.</li>
          <li>
            Press <strong>Sign in</strong>, and sign in with the family account
            that belongs to the person using it. You come straight back.
          </li>
          <li>If it asks for your name, type it.</li>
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
          Press a message to choose what to do with it. In the phone and tablet
          app, hold your finger on it. With a keyboard, move to the message and
          press <strong>Options</strong>.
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
          <li>
            <strong>Block</strong> hides everything that person writes from you.
            They aren&apos;t told, but the parents in your family can see it and
            undo it. To see them again yourself, press your family&apos;s name
            and then <strong>Unblock</strong>.
          </li>
        </ul>
        <p>
          Under your newest message you can see who has had it on their screen.
          Others see the same about you, and when you are writing.
        </p>
      </Section>

      <Section title="Photos">
        <ul className={LIST}>
          <li>
            Press the <strong>picture button</strong> beside the box you write
            in. Choose a photo, add a few words if you like, and send it. On the
            website you can also take one. You only see the button if you may
            send photos.
          </li>
          <li>
            Your device makes the photo smaller first. Where and when it was
            taken, and with which phone, stay behind.
          </li>
          <li>
            Press a photo, then <strong>Larger</strong>, to see it better. In
            the phone and tablet app, press the photo itself.
          </li>
          <li>
            Only people in your family can open it. If you remove it, the photo
            is deleted, but someone may already have saved a copy.
          </li>
          <li>
            A TV shows photos from the last day on its Family messages page. The
            display and the screen saver never show them.
          </li>
        </ul>
      </Section>

      <Section title="Notifications">
        <p>
          The phone and tablet app can tell you when your family writes or
          calls, also when it is closed. It asks once above the chat. You can
          also open <strong>Settings</strong>, then{" "}
          <strong>Notifications</strong>.
        </p>
        <ul className={LIST}>
          <li>
            Choose what you hear about: chat messages, answers to you, board
            notices and family calls.
          </li>
          <li>
            Nights are quiet from 8 in the evening until 7 in the morning.
            Messages then come without a sound, and calls don&apos;t come. Move
            the hours, or turn quiet time off.
          </li>
          <li>
            A notification says who wrote, never what. Your name can show on
            your family&apos;s locked phones.
          </li>
          <li>Each phone and tablet has its own choices. TVs show none.</li>
        </ul>
      </Section>

      <Section title="Widgets">
        <p>
          The phone and tablet app has three for your home screen: the family
          board, the weather, and how many sleeps to a day you choose. Open{" "}
          <strong>Settings</strong>, then <strong>Home screen widgets</strong>,
          to choose the day and read how to add them. Anyone who sees your home
          screen can read the newest notice.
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
          display, open settings and turn off Family campfire.
        </p>
      </Section>

      <Section title="For parents">
        <ul className={LIST}>
          <li>
            Give each child their own account. A device signed in as you writes
            as you.
          </li>
          <li>
            To take a message down for everyone, press it, then press Remove. In
            the phone and tablet app, hold your finger on it instead. Everyone
            can do this with their own messages.
          </li>
          <li>
            Press your family&apos;s name at the top to turn writing off for
            someone. They can still read.
          </li>
          <li>
            Photos start off for everyone but parents. Turn them on for each
            child in the same place. Before their first photo, a child reads a
            short reminder about what not to show.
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
    </ReadingPage>
  );
}
