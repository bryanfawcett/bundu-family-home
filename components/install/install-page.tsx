"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { BackToDisplay } from "@/components/layout/back-to-display";
import { BUTTON, SettingsCard } from "@/components/ui/settings-parts";
import { INSTALL_LINKS_PATH, type InstallLinks } from "@/lib/install/links";
import { AndroidSteps, InstallProblems, TvSteps } from "./install-steps";

async function load(): Promise<InstallLinks> {
  const response = await fetch(INSTALL_LINKS_PATH, { cache: "no-store" });
  if (!response.ok) throw new Error(`Install links: ${response.status}`);
  const { data }: { data: InstallLinks } = await response.json();
  return data;
}

const subscribe = () => () => {};
const useOnDevice = (pattern: RegExp) =>
  useSyncExternalStore(
    subscribe,
    () => pattern.test(navigator.userAgent),
    () => false,
  );

/** A button on the device itself, and a code for any other one. */
function GetIt({
  link,
  store,
  here,
}: {
  link: string;
  store: string;
  /** This device can install it. */
  here: boolean;
}) {
  return (
    <div className="space-y-4">
      {here && (
        <a href={link} className={`${BUTTON.primary} w-full`}>
          <Download className="size-5" aria-hidden="true" />
          Install from {store}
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
          <p>
            {here
              ? "For another phone or tablet, scan this with its camera."
              : "Scan this with the camera of the phone or tablet."}
          </p>
          <p>
            Or open this link there:{" "}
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
  const onAndroid = useOnDevice(/Android/);
  const onApple = useOnDevice(/iPhone|iPad|iPod/);

  return (
    <div className="mzizi-page min-h-screen bg-background text-[1.0625rem] leading-normal text-foreground">
      {!next && <BackToDisplay inBrowser />}
      <main
        id="main-content"
        className="mx-auto max-w-2xl space-y-5 px-[17px] pb-28 pt-7"
      >
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight">
            Put the family app on your phone, tablet or TV
          </h1>
          <p>
            The app is still being tested, so only people who were invited can
            install it.
          </p>
          {next && (
            <a href={next} className={`${BUTTON.outline} mt-2`}>
              Not now, go to my family home
            </a>
          )}
        </header>

        <SettingsCard title="Android phone or tablet">
          {links?.android ? (
            <GetIt link={links.android} store="Google Play" here={onAndroid} />
          ) : (
            <p role="status">
              {links
                ? "There is no link to share yet."
                : isError
                  ? "The link can't be shown right now. Try again soon."
                  : "Getting the link…"}
            </p>
          )}
          <AndroidSteps />
        </SettingsCard>

        <SettingsCard title="Google TV">
          <TvSteps />
        </SettingsCard>

        <SettingsCard title="iPhone or iPad">
          {links?.apple ? (
            <GetIt link={links.apple} store="TestFlight" here={onApple} />
          ) : (
            <p>
              There is no link for these yet. Until then, open home.bundu.family
              in Safari, press Share, then Add to Home Screen.
            </p>
          )}
        </SettingsCard>

        <SettingsCard title="If it doesn't work">
          <InstallProblems />
        </SettingsCard>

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
