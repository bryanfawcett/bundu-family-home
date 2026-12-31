"use client";

import Link from "next/link";
import { useState } from "react";
import { siteConfig } from "@/lib/data/site";
import { cn } from "@/lib/utils";
import { SUPPORT } from "@/lib/data/support";
import { TurnstileCheck } from "@/components/support/turnstile";
import { ReadingPage } from "@/components/layout/reading-page";
import { BUTTON, INPUT, LINK, TEXTAREA } from "@/components/ui/styles";

const EMPTY = { name: "", email: "", subject: "", message: "" };

export default function SupportPage() {
  const siteKey = SUPPORT.siteKey;
  const [message, setMessage] = useState(EMPTY);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [reset, setReset] = useState(0);

  const field = (name: keyof typeof EMPTY) => ({
    id: name,
    name,
    required: true,
    disabled: sending,
    maxLength: SUPPORT.limits[name],
    value: message[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => setMessage({ ...message, [name]: event.target.value }),
    className: cn(INPUT, "w-full"),
  });

  return (
    <ReadingPage
      title="Write to us"
      signedOut
      intro={
        <p>
          The{" "}
          <Link href="/help" className={LINK}>
            guides
          </Link>{" "}
          may already have the answer. If not, write to{" "}
          <a href={`mailto:${siteConfig.supportEmail}`} className={LINK}>
            {siteConfig.supportEmail}
          </a>
          , or send the form below.
        </p>
      }
    >
      <form
        className="space-y-6"
        action={SUPPORT.endpoint}
        method="POST"
        aria-busy={sending}
        onSubmit={async (event) => {
          event.preventDefault();
          if (sending) return;
          if (!token) {
            setStatus(SUPPORT.verification);
            return;
          }
          setSending(true);
          setStatus("");
          try {
            const response = await fetch(SUPPORT.endpoint, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({
                ...message,
                "cf-turnstile-response": token,
              }),
              signal: AbortSignal.timeout(20_000),
            });
            const body = await response.json();
            // Formspree's SDK identifies success by a string `next`, not `ok`.
            // Keep the receipt inline; never navigate to an untrusted response URL.
            if (
              !response.ok ||
              !body ||
              typeof body !== "object" ||
              "error" in body ||
              "errors" in body ||
              typeof body.next !== "string"
            )
              throw new Error("Submission not accepted");
            setStatus(SUPPORT.success);
            setMessage(EMPTY);
          } catch {
            setStatus(SUPPORT.failed);
          } finally {
            setToken("");
            setReset((value) => value + 1);
            setSending(false);
          }
        }}
      >
        <div className="space-y-2">
          <label htmlFor="name" className="block">
            Your name
          </label>
          <input type="text" autoComplete="name" {...field("name")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="email" className="block">
            Your email address
          </label>
          <input type="email" autoComplete="email" {...field("email")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="subject" className="block">
            What is it about?
          </label>
          <input type="text" {...field("subject")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="message" className="block">
            Your message
          </label>
          <textarea rows={6} {...field("message")} className={TEXTAREA} />
        </div>
        <p>{SUPPORT.privacy}</p>
        {siteKey ? (
          <TurnstileCheck
            siteKey={siteKey}
            reset={reset}
            onToken={(value) => {
              setToken(value);
              if (value)
                setStatus((current) =>
                  current === SUPPORT.verificationError ||
                  current === SUPPORT.verification
                    ? ""
                    : current,
                );
            }}
            onError={() => setStatus(SUPPORT.verificationError)}
          />
        ) : (
          <p>{SUPPORT.unavailable}</p>
        )}
        <button
          type="submit"
          className={BUTTON.primary}
          disabled={sending || !token || !siteKey}
        >
          {sending ? SUPPORT.sending : SUPPORT.send}
        </button>
        <p role="status" aria-live="polite">
          {status}
        </p>
      </form>

      <p>{siteConfig.legalName} runs the Bundu Family app.</p>
    </ReadingPage>
  );
}
