import type { Metadata } from "next";
import { InAppleApp } from "@/components/layout/in-apple-app";
import { ReadingPage, Section } from "@/components/layout/reading-page";
import { LIST } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "On your TV | Bundu Family",
  description: "The remote, the screen saver, and what each TV can show.",
};

export default function TvGuide() {
  return (
    <ReadingPage
      title="On your TV"
      signedOut
      intro={
        <p>
          <InAppleApp show="The Apple TV app works with the remote alone.">
            There is one app for Google TV and Android TV, and one for Apple TV.
            Both work with the remote alone.
          </InAppleApp>
        </p>
      }
    >
      <InAppleApp>
        <Section title="Finding your way on Google TV">
          <ul className={LIST}>
            <li>
              The bar at the bottom has Home, Family, Call, Themes and Profile.
              Go left or right, and press OK to open one.
            </li>
            <li>
              Keep going left for the menu with everything else, such as
              Settings and Help. Right or Back closes it.
            </li>
            <li>
              The bar goes away after ten seconds, or when you press OK on Home.
              Press any button to see it again.
            </li>
          </ul>
        </Section>
      </InAppleApp>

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
            It only runs while the family home is open.{" "}
            <InAppleApp show="Apple TV doesn't let other apps replace its own screen saver.">
              Apple TV and most Google TVs don&apos;t let other apps replace
              their own screen saver.
            </InAppleApp>
          </li>
          <InAppleApp>
            <li>
              Some Android TVs do. Look for <strong>Screen saver</strong> in the
              TV&apos;s settings, and choose <strong>Bundu Family</strong> if it
              is listed.
            </li>
          </InAppleApp>
        </ul>
      </Section>

      <Section title="What Apple TV doesn't show yet">
        <p>
          Apple TV can&apos;t open web pages, so its app has its own screens. It
          shows the time, weather, the family&apos;s messages and every theme,
          including the ones you uploaded, in the light outside. Family calls,
          family quests, share prices and exchange rates are only{" "}
          <InAppleApp>on Google TV and </InAppleApp>in a browser for now.
        </p>
      </Section>
    </ReadingPage>
  );
}
