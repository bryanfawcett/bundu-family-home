import type { Metadata } from "next";
import { siteConfig } from "@/lib/data/site";
import { ReadingPage, Section } from "@/components/layout/reading-page";
import { LINK, LIST } from "@/components/ui/styles";
import { DELETION } from "@/lib/family/deletion";

export const metadata: Metadata = {
  title: "Privacy policy | Bundu Family",
  description: "What the Bundu Family app keeps about you, and who sees it.",
};

/**
 * Google Play links here, and so do the TV app's settings. Update it, and the
 * Data safety form in Play Console, whenever the app starts to keep, send or
 * show something new.
 */
export default function PrivacyPolicyPage() {
  const email = (
    <a href={`mailto:${siteConfig.supportEmail}`} className={LINK}>
      {siteConfig.supportEmail}
    </a>
  );

  return (
    <ReadingPage
      title="Bundu Family app privacy policy"
      signedOut
      forTv
      intro={
        <>
          <p>Last updated: 26 December 2026</p>
          <p>
            The Bundu Family app is a private home screen for one family&apos;s
            TVs, phones and tablets. It shows the time, the weather and your
            family&apos;s messages, and on most devices exchange rates. Share
            prices aren&apos;t in the iPhone, iPad and Apple TV apps, and news
            is only on the website and in the Google TV app.{" "}
            {siteConfig.legalName} runs it, in its apps for TVs, phones and
            tablets and at home.bundu.family. There are no ads and no tracking,
            and we never sell what we know about you.
          </p>
        </>
      }
    >
      <Section title="What we keep">
        <ul className={LIST}>
          <li>
            <strong>Your account.</strong> You sign in on WorkOS&apos;s page, on
            your phone, tablet or computer. Your name, email address, the family
            you belong to and a record of your sign-ins are kept by WorkOS, the
            company that runs sign-in for us. We use them only to let the right
            people in.
          </li>
          <li>
            <strong>Your sign-in.</strong> Each TV, phone, tablet or computer
            keeps two cookies that hold your account number and your
            family&apos;s, so you don&apos;t have to sign in again. They are not
            used to follow you.
          </li>
          <li>
            <strong>Your settings.</strong> The theme, the clock format, what
            the display shows, finished Christmas quests, the weather location
            and your family&apos;s number stay on the device.
          </li>
          <li>
            <strong>Your family&apos;s messages.</strong> The name you choose,
            what you write in the chat or on the message board, when you wrote
            it, your reactions, and the last message you have seen. Your family
            sees all of this, and when you are writing, which isn&apos;t kept.
            Messages are kept in Mukoko&apos;s database, which we also run. We
            use them only to show them to your family. The last messages are
            also copied onto each phone, tablet or TV that shows them, so that
            they open quickly.
          </li>
          <li>
            <strong>Photos you send.</strong> Your device makes a photo smaller
            before it sends it, and leaves out where and when it was taken and
            with which phone. The phone and tablet app gets only the photos you
            pick. Cloudflare keeps it for us in private storage that only this
            app can open, and the app checks each time that whoever asks is in
            your family. We don&apos;t scan your photos. A photo stays until
            someone removes it, and then it is deleted. Children can&apos;t send
            photos until a parent allows it.
          </li>
          <li>
            <strong>Your home and work address.</strong> Only if you are an
            adult and type one on your Profile page. It is kept in Mukoko&apos;s
            database, so that your other Mukoko apps can use it too. Nobody else
            can see it, not even your family. With it we keep roughly where it
            is, to about a kilometre, for the weather. You can change or remove
            it at any time, and it is deleted with your account.
          </li>
          <li>
            <strong>Notifications.</strong> Only if you turn them on in the
            phone or tablet app. Cloudflare then keeps an address for that
            device that Apple or Google gives it, what you want to hear about,
            your quiet time and your time zone, so that we can tell you when
            your family writes or calls. It is deleted when you turn
            notifications off or sign out, when we learn that the app was
            removed, or when the app hasn&apos;t been opened for 60 days. TVs
            get no notifications.
          </li>
          <li>
            <strong>Widgets.</strong> If you put one on your home screen, your
            device keeps the newest board notice, who is on a call, the weather
            and the day you count down to, so that it can show them. They stay
            on the device, and signing out clears them.
          </li>
          <li>
            <strong>Reports.</strong> When you report a message, Cloudflare
            keeps who reported which message and who wrote it, but not what it
            says. The parents in your family see it, unless they wrote the
            message themselves. We don&apos;t get a copy.
          </li>
          <li>
            <strong>Blocking.</strong> When you block someone, Cloudflare keeps
            who blocked whom until you unblock them. The parents in your family
            see it, unless it is them you blocked. Your device looks for rude
            words itself, and tells nobody what it finds.
          </li>
          <li>
            <strong>Themes you upload.</strong> The pictures and words in a
            theme are kept by Cloudflare, which hosts the app, and only your
            family can see them. They stay until someone in your family removes
            the theme.
          </li>
          <li>
            <strong>The shares your family follows.</strong> Cloudflare keeps
            the list a parent chose, but not which parent. Only your family can
            see it.
          </li>
          <li>
            <strong>Technical records.</strong> Cloudflare, which hosts the app,
            records each request to it, and the steps the app took to answer,
            for a week so that we can fix faults. A record can include your
            internet address, the rough area it belongs to and the kind of
            device. We keep names, email addresses, messages and sign-in codes
            out of it.
          </li>
          <li>
            <strong>Faults.</strong> When something in the app breaks, a report
            goes to Sentry, a service for finding faults. It says what broke,
            when, and where in our code, and from the apps also the model of the
            device and its software version. We take out names, email addresses,
            messages and sign-in codes first, and Sentry is set not to keep your
            internet address or the area it belongs to. Nothing on the screen is
            recorded. Reports are kept in the European Union for up to 90 days.
          </li>
        </ul>
      </Section>

      <Section title="Video calls">
        <p>
          Your camera and microphone stay off until you start or join a call. A
          voice call uses only the microphone, and you can turn the camera on or
          off during any call. The phone and tablet apps ask for them the first
          time you need them, and you can take that back in the device&apos;s
          settings. The TV apps never use a camera or microphone. Everyone in
          your family who joins can see and hear you, and a TV can show the call
          too. The call always tells you when one does. In the iPhone and iPad
          app a call goes on while you use another app or lock the screen: your
          camera stops, your microphone stays on, and the lock screen shows who
          is on the call until you leave.
        </p>
        <p>
          Cloudflare carries the pictures and sound between you. Calls are never
          recorded. Afterwards we keep only the technical records described
          above, which show that a device joined a call. The name you type stays
          on your device, ready for the next call.
        </p>
      </Section>

      <Section title="Location">
        <p>
          The app works out the area you are in, usually your city, from your
          internet address and time zone. It uses this for the weather, and for
          sunrise and sunset in the themes, and nothing else. TVs never ask for
          your location. A phone or tablet asks only after you tap to see the
          weather where you are, and a web browser only after you press
          &quot;Use my location&quot; in settings. You can say no. The phone and
          tablet app asks for your rough position only, and uses it only while
          the app is open. The position is rounded to about a kilometre before
          it is kept or sent anywhere, and only the last one is kept. You can
          choose a different place in settings at any time.
        </p>
        <p>
          If your profile has a home or work address, the app shows the weather
          there: at home on a TV you signed in, and on a phone, tablet or
          computer that isn&apos;t using its own position. It gets the position
          to about a kilometre, never the address itself, and only for the
          person who is signed in. The screen says &quot;Home&quot; or
          &quot;Work&quot;, not where that is.
        </p>
        <p>
          The place stays on that TV, phone or tablet. We don&apos;t save it
          with your family, and the rest of the family can&apos;t see it.
        </p>
        <p>
          The list of towns in settings comes from{" "}
          <a href="https://www.geonames.org" className={LINK}>
            GeoNames
          </a>{" "}
          (CC BY 4.0). It is part of the app, so opening it tells GeoNames
          nothing.
        </p>
      </Section>

      <Section title="Who else receives something">
        <ul className={LIST}>
          <li>
            <strong>WorkOS</strong> handles sign-in, as described above.
          </li>
          <li>
            <strong>Cloudflare</strong> hosts the app, carries its traffic and
            passes your family&apos;s messages between your screens. It also
            stores the name each person chose.
          </li>
          <li>
            <strong>MongoDB</strong> hosts the Mukoko database where your
            family&apos;s messages are kept.
          </li>
          <li>
            <strong>Expo</strong>, and then <strong>Apple</strong> or{" "}
            <strong>Google</strong>, carry a notification to your phone or
            tablet, if you turned them on. They see the device&apos;s address
            and the words on it, such as &quot;Rudo wrote in the chat&quot;. The
            message or photo itself is never in it.
          </li>
          <li>
            <strong>Sentry</strong> receives a report when something breaks, as
            described above.
          </li>
          <li>
            <strong>Mukoko Weather</strong>, which we also run, receives the
            location to send back a forecast. If you share where you are, it
            also finds the name of the place, with help from OpenStreetMap.
            Neither learns whose location it is.
          </li>
          <li>
            <strong>OpenStreetMap</strong> receives the name of a place you type
            in settings, and roughly which region you are in, to find it on the
            map. For an address you save, it receives the street and town
            without the house number, and nothing that says it is yours.
          </li>
        </ul>
        <p>
          Our server asks Mukoko Weather and OpenStreetMap for you, so they
          don&apos;t see your internet address. Older versions of the apps ask
          them directly, until they are updated. The other services see it, as
          any website does. News, exchange rates and share prices are fetched by
          our server, which sends nothing about you. When a parent looks for a
          share to follow, what they type goes to Yahoo Finance the same way.
        </p>
      </Section>

      <Section title="How it is protected">
        <p>
          Everything travels over an encrypted connection. Only people who have
          been added to a family can sign in to it, and one family never sees
          another&apos;s. Everyone in the family can read its messages, and the
          TV shows them to anyone in the room. The few people who look after
          Mukoko&apos;s database could also read them there.
        </p>
      </Section>

      <Section title="How long we keep it, and how to delete it">
        <ul className={LIST}>
          <li>
            Signing out in settings removes your sign-in from that device.
            Removing the app, or clearing its data in the device&apos;s
            settings, removes everything on it. If you back up an iPhone or
            iPad, Apple&apos;s backup can hold your settings and the last
            messages too.
          </li>
          <li>
            Messages stay until someone removes them. You can remove your own at
            any time, and a parent can remove anyone&apos;s. They disappear for
            the whole family at once. The words of a chat message are deleted. A
            notice taken off the board stays in the database, where no family
            can see it, until you ask us to delete it. Backups can hold both a
            while longer. Signing out removes the copy on that device.
          </li>
          <li>
            Anyone in your family can remove an uploaded theme at
            home.bundu.family/themes. Its pictures are deleted with it.
          </li>
          <li>
            We keep your account for as long as you belong to a family here. To
            see or correct it, write to {email}.
          </li>
        </ul>
      </Section>

      <Section title="Deleting your account">
        <p>
          Open Settings, Privacy, Delete my account, on the website or in the
          phone and tablet app. If you can&apos;t sign in, write to {email}.{" "}
          {DELETION.how}
        </p>
        <p>We delete:</p>
        <ul className={LIST}>
          {DELETION.goes.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>{DELETION.whole}</p>
        <p>What stays:</p>
        <ul className={LIST}>
          {DELETION.stays.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>
          When you ask, Cloudflare keeps your account number and the date, and
          emails them to us with your name.
        </p>
      </Section>

      <Section title="Children">
        <p>
          The app is for families, and that includes children. An adult in the
          family decides which children get an account and asks us to add them.
          Nobody can join on their own.
        </p>
        <p>
          For a child we keep the same few things as for an adult, listed above,
          including the messages they write, and nothing more. A parent or
          guardian can ask to see, correct or delete a child&apos;s account at
          any time by writing to {email}.
        </p>
        <p>
          A child can write only to their own family, never to strangers. A
          parent can turn writing off for a child, and remove any message.
          Before anyone writes for the first time, the app explains how to stay
          safe.
        </p>
      </Section>

      <Section title="Changes and questions">
        <p>
          When the app starts to do something new with your information, we
          update this page and the date at the top first. For anything else,
          write to {email}.
        </p>
        <p>
          {siteConfig.legalName}, {siteConfig.location}
        </p>
      </Section>
    </ReadingPage>
  );
}
