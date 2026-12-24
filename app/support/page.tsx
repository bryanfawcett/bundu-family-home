"use client";

import Link from "next/link";
import { useState } from "react";
import { siteConfig } from "@/lib/data/site";
import { buildSupportMailto } from "@/lib/support-mailto";

const FIELD =
  "min-h-12 w-full rounded-lg border border-stone-500 bg-background px-4 py-2 outline-none focus-visible:ring-4 focus-visible:ring-purple-600";
const LINK = "font-semibold text-tanzanite underline";

const EMPTY = { name: "", email: "", subject: "", message: "" };

export default function SupportPage() {
  const [message, setMessage] = useState(EMPTY);
  const [opened, setOpened] = useState(false);

  const field = (name: keyof typeof EMPTY) => ({
    id: name,
    name,
    required: true,
    value: message[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => setMessage({ ...message, [name]: event.target.value }),
    className: FIELD,
  });

  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">Write to us</h1>
        <p>
          The{" "}
          <Link href="/help" className={LINK}>
            guides
          </Link>{" "}
          may already have the answer. If not, write to{" "}
          <a href={`mailto:${siteConfig.supportEmail}`} className={LINK}>
            {siteConfig.supportEmail}
          </a>
          , or fill this in and it opens in your email app.
        </p>
      </header>

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          window.location.href = buildSupportMailto(message);
          setOpened(true);
        }}
      >
        <div className="space-y-2">
          <label htmlFor="name">Your name</label>
          <input type="text" autoComplete="name" {...field("name")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="email">Your email address</label>
          <input type="email" autoComplete="email" {...field("email")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="subject">What is it about?</label>
          <input type="text" {...field("subject")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="message">Your message</label>
          <textarea rows={6} {...field("message")} />
        </div>
        <button
          type="submit"
          className="min-h-12 rounded-full bg-stone-950 px-6 text-base font-semibold text-stone-50 outline-none focus-visible:ring-4 focus-visible:ring-purple-600 focus-visible:ring-offset-2"
        >
          Open in my email app
        </button>
        <p role="status">
          {opened &&
            "Now press Send in your email app. If nothing opened, write to the address above."}
        </p>
      </form>

      <p>{siteConfig.legalName} runs the Bundu Family app.</p>
    </main>
  );
}
