import type { Metadata } from "next";
import Link from "next/link";
import {
  AndroidSteps,
  AppleAppSteps,
  InstallProblems,
  IphoneSteps,
  TvSteps,
} from "@/components/install/install-steps";
import { INSTALL_PATH } from "@/lib/install/links";
import { InAppleApp } from "@/components/layout/in-apple-app";
import { ReadingPage, Section } from "@/components/layout/reading-page";
import { LINK, LIST, STEPS } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Start here | Bundu Family",
  description:
    "Set up the family home on a TV, phone or tablet, and find your way around.",
};

export default function GettingStartedGuide() {
  return (
    <ReadingPage
      title="Start here"
      signedOut
      intro={
        <p>
          The family home turns your TV into a screen for the whole family, with
          the time, the weather, moving scenes and family calls. It works on
          phones, tablets and computers too.
        </p>
      }
    >
      <Section title="Before you start">
        <p>
          Ask the person who set up your family to add your email address. Until
          they do, you can sign in but not see your family home.
        </p>
      </Section>

      <InAppleApp>
        <Section title="Put it on your TV">
          <p>
            These steps are for Google TV and Android TV. Apple TV has its own
            app, still being tested: ask the person who set up your family for
            an invite.{" "}
            <Link href="/help/tv" className={LINK}>
              See what each TV shows
            </Link>
            .
          </p>
          <ol className={STEPS}>
            <li>
              Send your family the email address of the Google account your TV
              uses. They send you back an invite link.
            </li>
            <li>
              Open the link on your phone with that same Google account, and
              accept the invite.
            </li>
            <li>
              Follow the link there to Google Play, and install the{" "}
              <strong>Bundu Family</strong> app on your TV.
            </li>
            <li>
              Open the app on the TV. It shows a QR code and a short code.
            </li>
            <li>
              Scan the QR code with your phone, and sign in there with your
              family account.
            </li>
            <li>
              If your phone asks for a code, type the 8 letters and numbers from
              the TV.
            </li>
          </ol>
          <p>
            The TV opens your family home by itself. If the code runs out first,
            press OK for a new one.
          </p>
        </Section>
      </InAppleApp>

      <Section title="Put it on your phone, tablet and TV">
        <InAppleApp show={<AppleAppSteps />}>
          <p>
            Any phone works with any TV. The app is still being tested, so only
            people who were invited can install it. The{" "}
            <Link href={INSTALL_PATH} className={LINK}>
              install page
            </Link>{" "}
            has the link, a QR code and the steps for your phone and your TV,
            once you are signed in. You also find it under Profile, at{" "}
            <strong>Install on another device</strong>.
          </p>
          <h3 className="text-xl">On an Android phone or tablet</h3>
          <AndroidSteps />
          <h3 className="text-xl">On an iPhone or iPad</h3>
          <IphoneSteps />
          <h3 className="text-xl">On a Google TV</h3>
          <TvSteps />
          <h3 className="text-xl">On an Apple TV</h3>
          <p>The link for Apple TV is coming. The install page will show it.</p>
          <h3 className="text-xl">If it doesn&apos;t work</h3>
          <InstallProblems />
        </InAppleApp>
        <p>
          <strong>Home</strong> has the time, the weather and the newest
          messages. <strong>Family</strong> is for reading and writing.{" "}
          <strong>Call</strong> joins the family call with your camera.{" "}
          <strong>Themes</strong> changes how Home looks, and{" "}
          <strong>Profile</strong> has who is in your family.{" "}
          <strong>Settings</strong>, at the top of Profile, has everything you
          can change and signing out. Under <strong>Privacy</strong> you write
          to us or ask us to delete your account.
        </p>
      </Section>

      <Section title="Use it in a browser">
        <p>
          On a computer, or on a tablet or phone without the app, use the
          website.
        </p>
        <ol className={STEPS}>
          <li>
            Open <strong>home.bundu.family</strong> in the browser.
          </li>
          <li>
            Press <strong>Sign in</strong>, and sign in with the email address
            your family added.
          </li>
          <li>You come straight back, and your family home opens.</li>
        </ol>
        <p>
          On a phone, the bar at the bottom goes to Home, Family, Call, Themes
          and Profile. <strong>Settings</strong> is at the top of Profile.
        </p>
        <p>
          You only see a QR code on a TV. If you share a tablet or computer,
          press Sign out in settings when you are done, so the next person signs
          in as themselves.
        </p>
      </Section>

      <Section title="Find your way with the remote">
        <ul className={LIST}>
          <li>
            <strong>OK</strong> opens settings.
          </li>
          <li>
            <strong>Right</strong> moves to Family messages, then to the family
            call. OK opens the one with the ring.
          </li>
          <li>
            In settings, <strong>up and down</strong> move through the list.{" "}
            <strong>Right</strong> goes into what is beside it, left comes back,
            and OK chooses. A ring shows where you are.
          </li>
          <li>
            <strong>Back</strong> closes what is open.
          </li>
        </ul>
        <p>
          On a computer, press S for settings, F to fill the screen and Esc to
          close.
        </p>
      </Section>

      <Section title="Make it yours">
        <p>Each TV, phone and tablet keeps its own settings:</p>
        <ul className={LIST}>
          <li>
            <strong>Theme</strong> changes the whole look. Pick a scene such as
            African Christmas or New Year&apos;s, or go back to Mzizi, the
            everyday look. You can also{" "}
            <Link href="/help/themes" className={LINK}>
              make your own
            </Link>
            . The scenes follow the sun where the screen is: sunrise, daylight,
            sunset and night.
          </li>
          <li>
            <strong>Clock format</strong> is 12 or 24 hours.
          </li>
          <li>
            <InAppleApp
              show={
                <>
                  <strong>Widgets</strong> turns the weather and the clock on or
                  off.
                </>
              }
            >
              <strong>Widgets</strong> turns the weather, clock and news on or
              off. News starts off, because the headlines aren&apos;t written
              for children. The phone, tablet and Apple TV apps have no news.
            </InAppleApp>
          </li>
          <li>
            <strong>Your place</strong>, under Weather, is found for you. A TV
            shows the weather at your home if your profile has your address.
            Otherwise it is a guess from the internet connection, so it can be
            another town. Pick yours from the list with the remote, or type your
            suburb. In a web browser you can also press Use my location. On a
            phone or tablet, press Use where I am, and the weather follows you.
            A place you choose stays until you change it.
          </li>
          <li>
            <strong>Screen saver</strong> plays a moving scene with the time
            after four quiet minutes. It starts on in the TV apps.
          </li>
          <li>
            <strong>Keep the screen on</strong> stops the TV going to sleep
            while the family home is open.
          </li>
        </ul>
        <InAppleApp
          show={
            <p>
              Settings also has a page with exchange rates, and the button to
              sign out.
            </p>
          }
        >
          <p>
            Settings also has a page with share prices and exchange rates, and
            the button to sign out. A parent can press{" "}
            <strong>Choose shares</strong> there, on a phone, tablet or
            computer. The whole family then sees the same ones, on the TV too.
          </p>
        </InAppleApp>
      </Section>

      <Section title="Write to your family">
        <p>
          You write from a phone or tablet, and the TV shows the messages around
          the family campfire. The{" "}
          <Link href="/help/family-messages" className={LINK}>
            family messages guide
          </Link>{" "}
          shows how.
        </p>
      </Section>

      <Section title="Call your family">
        <p>
          You talk from a phone or tablet, and the TV shows everyone together.
          The{" "}
          <Link href="/help/family-calls" className={LINK}>
            family calls guide
          </Link>{" "}
          shows how.
        </p>
      </Section>

      <Section title="Keep your sign-in safe">
        <p>
          Open <strong>Profile</strong>, press <strong>Settings</strong>, then{" "}
          <strong>Security</strong>. You can turn two-step sign-in on or off,
          and remove passkeys you don&apos;t use. We email you a code before
          anything changes.
        </p>
        <p>
          Getting a new phone? Turn two-step sign-in off before you give up the
          old one, then turn it on again with the new one.
        </p>
      </Section>

      <Section title="If something goes wrong">
        <ul className={LIST}>
          <li>
            <strong>
              &ldquo;That account isn&apos;t in a family here&rdquo;
            </strong>
            : you signed in with an email address your family hasn&apos;t added.
            Use another one, or ask them to add it.
          </li>
          <li>
            <strong>
              &ldquo;Sign-in isn&apos;t available right now&rdquo;
            </strong>
            : check that the TV or phone is online, then try again.
          </li>
          <li>
            <strong>
              The sign-in page asks for a passkey you don&apos;t have
            </strong>
            : close it and choose to get a code by email instead.
          </li>
          <li>
            <strong>
              It asks for a code from an app, and you don&apos;t have the app
            </strong>
            : if you are still signed in on another phone, tablet or computer,
            open Two-step sign-in there and turn two-step sign-in off. If not,
            ask the person who set up your family to reset it. Your next sign-in
            then needs only the emailed code.
          </li>
          <li>
            For anything else,{" "}
            <Link href="/support" className={LINK}>
              write to us
            </Link>
            .
          </li>
        </ul>
      </Section>
    </ReadingPage>
  );
}
