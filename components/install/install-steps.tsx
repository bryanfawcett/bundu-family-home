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
        Open <strong>Bundu Family Home</strong> and press{" "}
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
        On the TV, open <strong>Bundu Family Home</strong>. Scan its QR code
        with your phone to sign in.
      </li>
      <li>
        Searching on the TV won&apos;t find the app while it is being tested.
      </li>
    </ol>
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
