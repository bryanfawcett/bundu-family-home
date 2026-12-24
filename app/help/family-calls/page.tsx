import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Family calls | Bundu Family Home",
  description: "How to call your family and see everyone on the TV.",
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

export default function FamilyCallsGuide() {
  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">Family calls</h1>
        <p>
          Talk to your family from a phone or tablet, and see everyone together
          on the TV. Only people in your family can join.
        </p>
      </header>

      <Section title="Join a call">
        <ol className={STEPS}>
          <li>
            In the phone or tablet app, press <strong>Call</strong>. Without the
            app, open <strong>home.bundu.family/calls</strong> in the browser.
            If it asks, press <strong>Sign in on this device</strong>, sign in,
            then come back to the page.
          </li>
          <li>
            Type the name your family calls you. The device remembers it for
            next time.
          </li>
          <li>
            Press <strong>Voice call</strong> to talk without a picture. You are
            on the call as soon as you allow the microphone.
          </li>
          <li>
            Or press <strong>Video call</strong> and allow the camera and
            microphone. Only you can see the picture until you press{" "}
            <strong>Join the call</strong>.
          </li>
          <li>Stand the phone or tablet up in front of you.</li>
        </ol>
        <p>
          Both are the same call, so you can talk to someone on video while your
          own camera is off. <strong>Start video</strong> and{" "}
          <strong>Stop video</strong> turn it on and off at any time. While it
          is off, the others and the TV see the first letter of your name.
        </p>
        <p>
          If you said no to the camera or microphone in the app, open the
          device&apos;s settings, find Bundu Family, and turn them on there.
        </p>
      </Section>

      <Section title="Show it on the TV">
        <p>
          On the display, press right on the remote to reach Family call, then
          OK. Everyone who joins appears in a grid. OK or Back closes the call
          on the TV; the phones and tablets stay on it.
        </p>
        <p>
          The TV makes no sound. You hear the others from your phone or tablet,
          so nobody hears themselves back.
        </p>
      </Section>

      <Section title="If you hear an echo">
        <p>
          Two devices on the call in the same room can hear each other. Share
          one device, press Mute on the other, or use headphones.
        </p>
        <p>
          In the app, headphones need a cable for now. With Bluetooth
          headphones, the sound comes from the phone or tablet itself.
        </p>
      </Section>

      <Section title="For parents">
        <ul className={LIST}>
          <li>
            Calls are never recorded. When a TV is showing the call, every phone
            and tablet on it says so.
          </li>
          <li>
            Anyone in your family can join at any time. Nobody else can, and
            there are no links to pass on.
          </li>
          <li>
            Mute stops the sound and Stop video stops the picture. Leave turns
            the camera and microphone off.
          </li>
          <li>
            A call uses mobile data, so use Wi-Fi if you can. It stops on its
            own after four hours.
          </li>
        </ul>
      </Section>
    </main>
  );
}
