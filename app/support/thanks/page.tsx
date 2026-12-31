import type { Metadata } from "next";
import { ReadingPage } from "@/components/layout/reading-page";
import { LINK } from "@/components/ui/styles";
import { SUPPORT } from "@/lib/data/support";

export const metadata: Metadata = { title: "Thank you | Bundu Family" };

/** Public landing for Formspree's configured successful-submission redirect. */
export default function ThanksPage() {
  return (
    <ReadingPage signedOut title={SUPPORT.thanks}>
      <p>{SUPPORT.after}</p>
      <p>
        <a href="/support" className={LINK}>
          {SUPPORT.back}
        </a>
      </p>
      <p>
        <a href="/help" className={LINK}>
          {SUPPORT.help}
        </a>
      </p>
    </ReadingPage>
  );
}
