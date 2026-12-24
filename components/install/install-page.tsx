"use client";

import { useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { BackToDisplay } from "@/components/layout/back-to-display";
import {
  BUTTON,
  ChoicePills,
  SettingsCard,
} from "@/components/ui/settings-parts";
import { INSTALL_LINKS_PATH, type InstallLinks } from "@/lib/install/links";
import {
  AndroidSteps,
  AppleTvSteps,
  InstallProblems,
  IphoneSteps,
  TestFlightSteps,
  TvSteps,
} from "./install-steps";

async function load(): Promise<InstallLinks> {
  const response = await fetch(INSTALL_LINKS_PATH, { cache: "no-store" });
  if (!response.ok) throw new Error(`Install links: ${response.status}`);
  const { data }: { data: InstallLinks } = await response.json();
  return data;
}

const subscribe = () => () => {};
const useOnDevice = (test: () => boolean) =>
  useSyncExternalStore(subscribe, test, () => false);
const ANDROID = () => /Android/.test(navigator.userAgent);
/** An iPad's browser says it is a Mac, but no Mac has a touch screen. */
const APPLE = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

type Phone = "android" | "apple";
type Tv = "google" | "apple";

const PHONES: { id: Phone; name: string }[] = [
  { id: "android", name: "Android" },
  { id: "apple", name: "iPhone or iPad" },
];
const TVS: { id: Tv; name: string }[] = [
  { id: "google", name: "Google TV" },
  { id: "apple", name: "Apple TV" },
];

/** A button on a device that can use the link, and a code for any other one. */
function GetIt({
  link,
  store,
  here,
  scanWith,
}: {
  link: string;
  store: string;
  here: boolean;
  scanWith: string;
}) {
  return (
    <div className="space-y-4">
      {here && (
        <a href={link} className={`${BUTTON.primary} w-full`}>
          <Download className="size-5" aria-hidden="true" />
          Open {store}
        </a>
      )}
      <div className="flex flex-wrap items-center gap-5">
        <QRCodeSVG
          value={link}
          size={184}
          marginSize={4}
          title={`QR code for ${store}`}
          className="shrink-0 rounded-xl bg-white"
        />
        <div className="min-w-48 flex-1 space-y-2">
          <p>Scan this with the camera of {scanWith}.</p>
          <p>
            Or open this link:{" "}
            <a
              href={link}
              className="font-medium text-primary underline [overflow-wrap:anywhere]"
            >
              {link}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Offered once after signing in, and always there under Profile. */
export function InstallPage({
  next,
}: {
  /** Where they were going when they signed in. */
  next?: string;
}) {
  const { data: links, isError } = useQuery({
    queryKey: ["install-links"],
    queryFn: load,
    staleTime: Infinity,
  });
  const onAndroid = useOnDevice(ANDROID);
  const onApple = useOnDevice(APPLE);
  const [chosenPhone, setPhone] = useState<Phone | null>(null);
  const [tv, setTv] = useState<Tv | null>(null);
  const phone =
    chosenPhone ?? (onAndroid ? "android" : onApple ? "apple" : null);
  const wait = isError
    ? "The link can't be shown right now. Try again soon."
    : "Getting the link…";
  const google = links?.android;

  return (
    <div className="mzizi-page min-h-screen bg-background text-[1.0625rem] leading-normal text-foreground">
      {!next && <BackToDisplay inBrowser />}
      <main
        id="main-content"
        className="mx-auto max-w-2xl space-y-5 px-[17px] pb-28 pt-7"
      >
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight">
            Put the Bundu Family app on your phone, tablet and TV
          </h1>
          <p>
            Any phone works with any TV. The app is still being tested, so only
            people who were invited can install it.
          </p>
          {next && (
            <a href={next} className={`${BUTTON.outline} mt-2`}>
              Not now, go to my family home
            </a>
          )}
        </header>

        <SettingsCard title="Your phone or tablet">
          <ChoicePills options={PHONES} value={phone} onChange={setPhone} />
          <div aria-live="polite" className="space-y-5">
            {phone === "android" && (
              <>
                {google ? (
                  <GetIt
                    link={google}
                    store="Google Play"
                    here={onAndroid}
                    scanWith="the Android phone or tablet"
                  />
                ) : (
                  <p role="status">
                    {links ? "There is no link to share yet." : wait}
                  </p>
                )}
                <AndroidSteps />
              </>
            )}
            {phone === "apple" &&
              (links?.apple ? (
                <>
                  <GetIt
                    link={links.apple}
                    store="TestFlight"
                    here={onApple}
                    scanWith="the iPhone or iPad"
                  />
                  <TestFlightSteps />
                </>
              ) : (
                <IphoneSteps />
              ))}
          </div>
        </SettingsCard>

        <SettingsCard title="Your TV">
          <ChoicePills options={TVS} value={tv} onChange={setTv} />
          <div aria-live="polite" className="space-y-5">
            {tv === "google" && (
              <>
                {google ? (
                  <GetIt
                    link={google}
                    store="Google Play"
                    here={onAndroid}
                    scanWith="an Android phone"
                  />
                ) : (
                  <p role="status">
                    {links ? "There is no link to share yet." : wait}
                  </p>
                )}
                <TvSteps />
              </>
            )}
            {tv === "apple" &&
              (links?.apple ? (
                <>
                  {phone !== "android" && (
                    <GetIt
                      link={links.apple}
                      store="TestFlight"
                      here={onApple}
                      scanWith="an iPhone or iPad"
                    />
                  )}
                  <AppleTvSteps phoneIsAndroid={phone === "android"} />
                </>
              ) : (
                <p>
                  The link for Apple TV is coming. This page will show it here.
                </p>
              ))}
          </div>
        </SettingsCard>

        {(phone === "android" || tv === "google") && (
          <SettingsCard title="If it doesn't work">
            <InstallProblems />
          </SettingsCard>
        )}

        {next && (
          <p>
            You can find this page again under Profile, at Install on another
            device.
          </p>
        )}
      </main>
    </div>
  );
}
