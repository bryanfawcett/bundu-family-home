const LIST = "list-decimal space-y-2 pl-6";

/** The same steps beside the link and in the guide. */
export function AndroidSteps() {
  return (
    <ol className={LIST}>
      <li>
        Ask a parent to add your Google account to the testers. It must be the
        account your phone or tablet uses for Google Play.
      </li>
      <li>Open the link on the phone or tablet, with that same account.</li>
      <li>Accept the invitation to test the app.</li>
      <li>
        Follow the link on that page to Google Play, and press{" "}
        <strong>Install</strong>.
      </li>
      <li>
        Open the <strong>Bundu Family</strong> app and press{" "}
        <strong>Sign in</strong>. Use the email address your family added.
      </li>
    </ol>
  );
}

export function TvSteps() {
  return (
    <ol className={LIST}>
      <li>
        Open the link on an Android phone or a computer, with the Google account
        that the TV uses, and accept the invitation. If your phone is an iPhone,
        use a computer.
      </li>
      <li>
        Go on to Google Play. On a computer, press <strong>Install</strong> and
        choose your TV. On an Android phone, press the arrow beside Install and
        choose your TV there.
      </li>
      <li>
        On the TV, open the <strong>Bundu Family</strong> app. Scan its QR code
        with your phone to sign in.
      </li>
      <li>
        Searching on the TV won&apos;t find the app while it is being tested.
      </li>
    </ol>
  );
}

/** Inside the iPhone and iPad app, which names no other system. */
export function AppleAppSteps() {
  return (
    <>
      <h3 className="text-xl">On another iPhone or iPad</h3>
      <ol className={LIST}>
        <li>
          Ask the person who set up your family for the link to the app, and
          open it on that iPhone or iPad.
        </li>
        <li>Install the app and open it.</li>
        <li>
          Press <strong>Sign in</strong>. Use the email address your family
          added.
        </li>
      </ol>
      <h3 className="text-xl">On an Apple TV</h3>
      <ol className={LIST}>
        <li>
          Use the same Apple account on the TV as on an iPhone or iPad that has
          the app. The TV needs tvOS 18 or later.
        </li>
        <li>
          On the TV, open the App Store and look for{" "}
          <strong>Bundu Family</strong> under your purchases. Install it.
        </li>
        <li>Open it, and scan its QR code with your phone to sign in.</li>
      </ol>
      <h3 className="text-xl">On anything else</h3>
      <p>
        Open <strong>home.bundu.family</strong> in a browser and sign in there.
      </p>
    </>
  );
}

/** Until there is a link for Apple devices. */
export function IphoneSteps() {
  return (
    <>
      <p>
        The link for iPhone and iPad is coming. Until then, the website works
        like an app:
      </p>
      <ol className={LIST}>
        <li>
          Open <strong>home.bundu.family</strong> in Safari and sign in.
        </li>
        <li>
          Press <strong>Share</strong>, then <strong>Add to Home Screen</strong>
          .
        </li>
      </ol>
    </>
  );
}

/** With the link, once Apple has checked the app. */
export function TestFlightSteps() {
  return (
    <>
      <ol className={LIST}>
        <li>
          Install <strong>TestFlight</strong> from the App Store. It is
          Apple&apos;s app for trying new apps.
        </li>
        <li>Open the link on the iPhone or iPad.</li>
        <li>
          Press <strong>Accept</strong>, then <strong>Install</strong>.
        </li>
        <li>
          Open the <strong>Bundu Family</strong> app and press{" "}
          <strong>Sign in</strong>. Use the email address your family added.
        </li>
      </ol>
      <p>
        Apple doesn&apos;t let children under 13 use TestFlight. A parent can
        install it with their own Apple account. On a child&apos;s own iPhone or
        iPad, open home.bundu.family in Safari instead.
      </p>
    </>
  );
}

/** An Android phone can't open the link, so its owner needs an email. */
export function AppleTvSteps({ phoneIsAndroid }: { phoneIsAndroid: boolean }) {
  return (
    <>
      <p>The TV needs tvOS 18 or later, and an Apple account.</p>
      {phoneIsAndroid ? (
        <ol className={LIST}>
          <li>
            Ask a parent to have you invited by email. The link doesn&apos;t
            work for a TV when your phone is Android.
          </li>
          <li>
            Install <strong>TestFlight</strong> from the App Store on the TV.
          </li>
          <li>Open the email on your phone. It shows a code.</li>
          <li>
            In TestFlight on the TV, choose <strong>Redeem</strong> and type the
            code. Then install the <strong>Bundu Family</strong> app.
          </li>
        </ol>
      ) : (
        <ol className={LIST}>
          <li>
            Open the link on an iPhone or iPad with TestFlight, and press{" "}
            <strong>Accept</strong>.
          </li>
          <li>
            Install <strong>TestFlight</strong> from the App Store on the TV,
            and sign in there with the same Apple account.
          </li>
          <li>
            In TestFlight on the TV, install the <strong>Bundu Family</strong>{" "}
            app.
          </li>
        </ol>
      )}
    </>
  );
}

export function InstallProblems() {
  return (
    <ul className="list-disc space-y-2 pl-6">
      <li>
        <strong>Google Play says the app isn&apos;t available:</strong> you are
        probably using another Google account. Press your picture in Google
        Play, change to the account that was invited, and open the link again.
      </li>
      <li>
        <strong>It is the right account:</strong> ask a parent whether it is on
        the list of testers. After it is added, it can take a few hours.
      </li>
      <li>
        <strong>The TV isn&apos;t in the list:</strong> open the link with the
        Google account that the TV uses.
      </li>
    </ul>
  );
}
