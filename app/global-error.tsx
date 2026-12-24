"use client";

import "./globals.css";
import { ProblemScreen } from "@/components/ui/problem-screen";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <ProblemScreen
          title="Something went wrong"
          detail="Your family home stopped working. Trying again usually helps."
          actions={[{ label: "Try again", onSelect: reset }]}
        />
      </body>
    </html>
  );
}
