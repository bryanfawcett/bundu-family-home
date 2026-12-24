import type { Metadata } from "next";
import { ScreenSaver } from "@/components/signage/screen-saver";

export const metadata: Metadata = {
  title: "Screen saver | Bundu Family Home",
};

/** What the Google TV app shows from the TV's own screen saver list. */
export default function ScreenSaverPage() {
  return (
    <main
      id="main-content"
      className="h-screen w-screen overflow-hidden bg-black"
    >
      <ScreenSaver />
    </main>
  );
}
