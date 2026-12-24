"use client";

import { useEffect, useState } from "react";
import { messageTime } from "@/components/family/message-item";
import { ReadingPage } from "@/components/layout/reading-page";
import { PROFILE_PATH, settingsPath } from "@/components/settings/sections";
import {
  BookOpen,
  MessageCircle,
  Palette,
  Search,
  Settings,
  Star,
  User,
  type Icon,
} from "@/components/ui/icons";
import {
  SettingsCard,
  SettingsLinkRow,
  SettingsRows,
} from "@/components/ui/settings-parts";
import { INPUT } from "@/components/ui/styles";
import { readLocalCopy } from "@/lib/family/local-copy";
import { MESSAGES_PATH, type FamilyRoomView } from "@/lib/family/messages";
import { INSTALL_PATH } from "@/lib/install/links";
import { search, type FoundGroup, type Target } from "@/lib/search";
import { cn } from "@/lib/utils";

const ICONS: Record<FoundGroup["title"], Icon> = {
  People: User,
  Chat: MessageCircle,
  Board: Star,
  Settings,
  Themes: Palette,
  Guides: BookOpen,
};

const HREFS: Partial<Record<Target, string>> = {
  chat: MESSAGES_PATH,
  theme: settingsPath("theme"),
  display: settingsPath("display"),
  weather: settingsPath("weather"),
  "two-step": `${PROFILE_PATH}#two-step`,
  passkeys: `${PROFILE_PATH}#passkeys`,
  install: INSTALL_PATH,
  privacy: "/privacy",
  support: "/support",
  themes: "/themes",
};

/** Nothing typed here leaves the device, and nothing is asked of a server. */
export function SearchPage() {
  const [typed, setTyped] = useState("");
  // Null once it is clear that this device has no copy.
  const [room, setRoom] = useState<FamilyRoomView | null>();
  useEffect(() => {
    void readLocalCopy().then((copy) => setRoom(copy ?? null));
  }, []);

  const groups = search(typed, room ?? undefined, messageTime);
  const count = groups.reduce((sum, { found }) => sum + found.length, 0);
  const asked = typed.trim() !== "";

  return (
    <ReadingPage title="Search" className="space-y-5">
      <form role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="search" className="sr-only">
          Search people, messages, settings and guides
        </label>
        <span className="relative block">
          <Search
            aria-hidden="true"
            className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="search"
            type="search"
            autoFocus
            autoComplete="off"
            enterKeyHint="search"
            placeholder="People, messages, settings"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className={cn(INPUT, "w-full pl-12")}
          />
        </span>
      </form>

      <p role="status" className={asked && count > 0 ? "sr-only" : undefined}>
        {!asked
          ? "Find people, messages, notices, settings, themes and guides. What you type stays on this device."
          : count === 0
            ? "Nothing found on this device. Try fewer words."
            : `${count} found`}
      </p>

      {groups.map(({ title, found }) => (
        <SettingsCard key={title} title={title}>
          <SettingsRows>
            {found.map(({ id, title: label, note, target }) => (
              <SettingsLinkRow
                key={id}
                icon={ICONS[title]}
                label={label}
                value={note}
                href={HREFS[target] ?? target}
              />
            ))}
          </SettingsRows>
        </SettingsCard>
      ))}

      {room === null ? (
        <p className="text-muted-foreground">
          This device has no messages yet. Open the family chat once, and you
          can search them here.
        </p>
      ) : (
        room?.hasEarlierChat && (
          <p className="text-muted-foreground">
            This looks through the newest {room.chat.length} chat messages,
            which are on this device. For older ones, scroll up in the family
            chat.
          </p>
        )
      )}
    </ReadingPage>
  );
}
