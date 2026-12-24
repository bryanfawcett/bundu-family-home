"use client";

import Link from "next/link";
import { useState } from "react";
import { siteConfig } from "@/lib/data/site";
import { cn } from "@/lib/utils";
import { buildSupportMailto } from "@/lib/support-mailto";
import { ReadingPage } from "@/components/layout/reading-page";
import { BUTTON, INPUT, LINK, TEXTAREA } from "@/components/ui/styles";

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
    className: cn(INPUT, "w-full"),
  });

  return (
    <ReadingPage
      title="Write to us"
      back="home"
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
          , or fill this in and it opens in your email app.
        </p>
      }
    >
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          window.location.href = buildSupportMailto(message);
          setOpened(true);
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
        <button type="submit" className={BUTTON.primary}>
          Open in my email app
        </button>
        <p role="status">
          {opened &&
            "Now press Send in your email app. If nothing opened, write to the address above."}
        </p>
      </form>

      <p>{siteConfig.legalName} runs the Bundu Family app.</p>
    </ReadingPage>
  );
}
