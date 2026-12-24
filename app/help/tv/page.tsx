import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "On your TV | Bundu Family Home",
  description: "The remote, the screen saver, and what each TV can show.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

const LIST = "list-disc space-y-3 pl-6";

export default function TvGuide() {
  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">On your TV</h1>
        <p>
          There is one app for Google TV and Android TV, and one for Apple TV.
          Both work with the remote alone.
        </p>
      </header>

      <Section title="The screen saver">
        <p>
          When nobody touches the remote for four minutes, the family home turns
          into a moving picture with the time on it. The time changes place now
          and then, so it never marks the screen. Press any button to come back.
        </p>
        <ul className={LIST}>
          <li>
            To turn it off, open Settings and choose{" "}
            <strong>Screen saver</strong>. Each TV has its own setting.
          </li>
          <li>
            After two hours the TV may go to sleep as usual. To stop that, turn
            on <strong>Keep the screen on</strong> in Settings.
          </li>
          <li>It never starts during a family call.</li>
          <li>
            It only runs while the family home is open. Apple TV and most Google
            TVs don&apos;t let other apps replace their own screen saver.
          </li>
          <li>
            Some Android TVs do. Look for <strong>Screen saver</strong> in the
            TV&apos;s settings, and choose <strong>Bundu Family Home</strong> if
            it is listed.
          </li>
        </ul>
      </Section>

      <Section title="What Apple TV doesn't show yet">
        <p>
          Apple TV can&apos;t open web pages, so its app has its own screens. It
          shows the time, weather, news, the family&apos;s messages and two
          themes, Mzizi and African Christmas. Family calls, family quests, the
          other themes, themes you uploaded, share prices and exchange rates are
          only on Google TV and in a browser for now.
        </p>
      </Section>
    </main>
  );
}
