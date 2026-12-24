import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { FamilyRoomView } from "../../../lib/family/messages";
import { search, type FoundGroup, type Target } from "../../../lib/search";
import type { ClockFormat } from "../apple/clock";
import { useNow } from "../apple/use-now";
import {
  BookOpen,
  MessageCircle,
  Palette,
  Search,
  Settings,
  Star,
  User,
  type Icon,
} from "../icons";
import { useColours } from "./look";
import type { Open } from "./navigation";
import { Card, Input, Page, SettingsLinkRow, Words } from "./parts";
import { useOpenSite } from "./site-page";
import { sentAt } from "./words";

const ICONS: Record<FoundGroup["title"], Icon> = {
  People: User,
  Chat: MessageCircle,
  Board: Star,
  Settings,
  Themes: Palette,
  Guides: BookOpen,
};

/** The app's own page for something. The website has the rest. */
const PAGES: Partial<Record<Target, Parameters<Open>>> = {
  chat: ["family"],
  theme: ["themes"],
  display: ["settings", "display"],
  weather: ["settings", "weather"],
  support: ["settings", "privacy"],
};
const SITE: Partial<Record<Target, string>> = {
  "two-step": "/settings#two-step",
  passkeys: "/settings#passkeys",
  install: "/install",
  privacy: "/privacy",
  themes: "/themes",
};

/** Nothing typed here leaves the phone or tablet. */
export function SearchScreen({
  room,
  clockFormat,
  onOpen,
}: {
  room: FamilyRoomView | null;
  clockFormat: ClockFormat;
  onOpen: Open;
}) {
  const colours = useColours();
  const openSite = useOpenSite();
  const now = useNow();
  const [typed, setTyped] = useState("");
  const known = room?.me.joined ? room : undefined;
  const groups = search(typed, known, ({ dateCreated }) =>
    sentAt(dateCreated, clockFormat, now),
  );
  const asked = typed.trim() !== "";
  const open = (title: string, target: Target) => {
    const page = PAGES[target];
    if (page) onOpen(...page);
    else openSite({ title, path: SITE[target] ?? target });
  };

  return (
    <Page title="Search">
      <View>
        <Input
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          placeholder="People, messages, settings"
          accessibilityLabel="Search people, messages, settings and guides"
          value={typed}
          onChangeText={setTyped}
          style={styles.input}
        />
        <View pointerEvents="none" style={styles.icon}>
          <Search size={21} color={colours.muted} />
        </View>
      </View>
      {!asked && (
        <Words>
          Find people, messages, notices, settings, themes and guides. What you
          type stays on this device.
        </Words>
      )}
      {asked && groups.length === 0 && (
        <Words accessibilityLiveRegion="polite">
          Nothing found on this device. Try fewer words.
        </Words>
      )}
      {groups.map(({ title, found }) => (
        <Card key={title} title={title}>
          <View>
            {found.map(({ id, title: label, note, target }) => (
              <SettingsLinkRow
                key={id}
                icon={ICONS[title]}
                label={label}
                value={note}
                onPress={() => open(label, target)}
              />
            ))}
          </View>
        </Card>
      ))}
      {!known ? (
        <Words muted>
          This device has no messages yet. Join the family chat, and you can
          search them here.
        </Words>
      ) : (
        known.hasEarlierChat && (
          <Words muted>
            {`This looks through the newest ${known.chat.length} chat messages, which are on this device. For older ones, scroll up in the family chat.`}
          </Words>
        )
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  input: { paddingLeft: 48 },
  icon: {
    position: "absolute",
    left: 17,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
});
