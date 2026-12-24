import Link from "next/link";
import { Tv } from "lucide-react";
import { Header, Footer } from "@/components/layout";
import { ChevronBand } from "@/components/festive/chevron-band";
import { Countdown, FamilyTree } from "@/components/festive/family-tree";
import { QuestPanel } from "@/components/festive/quest-panel";
import { SavannaScene } from "@/components/festive/savanna-scene";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="relative flex-1">
        <SavannaScene />
        <Header />
        <main
          id="main-content"
          className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 pb-16 pt-6 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:pt-10"
        >
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <h1 className="text-5xl leading-none text-foreground sm:text-7xl">
              <Countdown />
            </h1>
            <p className="mt-4 text-xl font-bold text-foreground">
              Kisimusi yakanaka! Every quest hangs an ornament on the family
              baobab.
            </p>
            <div className="mt-4 h-64 w-full max-w-lg sm:h-96">
              <FamilyTree />
            </div>
          </div>
          <div className="flex flex-col gap-6">
            <QuestPanel />
            <Link
              href="/signage"
              className="button-game flex min-h-14 items-center justify-center gap-3 px-6 text-xl"
            >
              <Tv aria-hidden="true" className="h-6 w-6" />
              Open the TV display
            </Link>
          </div>
        </main>
      </div>
      <ChevronBand className="bg-dusk-950 text-mango" />
      <Footer />
    </div>
  );
}
