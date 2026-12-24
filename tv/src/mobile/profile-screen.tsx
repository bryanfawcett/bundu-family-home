import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import CircleHelp from "lucide-react-native/icons/circle-question-mark";
import CircleUser from "lucide-react-native/icons/circle-user";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Info from "lucide-react-native/icons/info";
import LogOut from "lucide-react-native/icons/log-out";
import Mail from "lucide-react-native/icons/mail";
import Monitor from "lucide-react-native/icons/monitor";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import TrendingUp from "lucide-react-native/icons/trending-up";
import UserX from "lucide-react-native/icons/user-x";
import { siteConfig } from "../../../lib/data/site";
import { clockDisagrees } from "../../../lib/signage/daylight";
import { chosenPlace, fetchTowns, findPlaces, type Town } from "../apple/api";
import type { Place, Preferences } from "../apple/preferences";
import { useRefreshed } from "../apple/use-refreshed";
import {
  ActionRow,
  Button,
  Card,
  ChoicePills,
  Input,
  PageTitle,
  ToggleRow,
  Words,
} from "./parts";
import { useOpenSite } from "./site-page";
import { useColours } from "./look";
import { YouCard, type StatusProps } from "./status-cards";
import type { WhereIAm } from "./use-where-i-am";

/**
 * Who is signed in, and the settings of this phone or tablet, on Mzizi's
 * standard settings page.
 */
const SECTIONS = [
  { id: "you", label: "You", icon: CircleUser },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "more", label: "More", icon: Info },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

const CLOCK_FORMATS = [
  { id: "12h", name: "12h" },
  { id: "24h", name: "24h" },
] as const;

const WIDGETS = [
  ["weather", "Weather"],
  ["clock", "Clock"],
  ["news", "News headlines"],
  ["messages", "Family campfire"],
] as const;

const DAY = 24 * 60 * 60_000;

interface ChangeProps {
  preferences: Preferences;
  onChange: (changes: Partial<Preferences>) => void;
}

function DisplaySettings({ preferences, onChange }: ChangeProps) {
  return (
    <>
      <Card title="Clock format">
        <ChoicePills
          options={CLOCK_FORMATS}
          value={preferences.clockFormat}
          onChange={(clockFormat) => onChange({ clockFormat })}
        />
      </Card>
      <Card title="Widgets" description="What the Home page shows.">
        <View>
          {WIDGETS.map(([key, label]) => (
            <ToggleRow
              key={key}
              label={label}
              checked={preferences[key]}
              onChange={() => onChange({ [key]: !preferences[key] })}
            />
          ))}
        </View>
      </Card>
      <Card title="Screen">
        <ToggleRow
          label="Keep the screen on"
          checked={preferences.keepScreenOn}
          onChange={() => onChange({ keepScreenOn: !preferences.keepScreenOn })}
        />
        <Words muted>
          For a tablet that stands in the kitchen. It uses more battery.
        </Words>
      </Card>
    </>
  );
}

function aboutPlace(place: Place): string {
  if (place.source === "fallback") {
    return `Your place could not be found, so this shows ${place.name}. Choose yours below.`;
  }
  if (clockDisagrees(new Date(), place)) {
    return `This shows ${place.name}, but your clock is set for somewhere else. Choose your place below.`;
  }
  return place.source === "ip"
    ? `This shows ${place.name}, a guess from your internet connection. If you are somewhere else, choose your place below.`
    : place.source === "gps"
      ? `This shows ${place.name}, where you are now.`
      : `This shows ${place.name}.`;
}

function WeatherSettings({
  preferences,
  place,
  whereIAm,
  onChange,
}: ChangeProps & { place: Place; whereIAm: WhereIAm }) {
  const towns = useRefreshed(fetchTowns, DAY).data ?? [];
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");

  const choose = (town: Town) => {
    onChange({ place: chosenPlace(town) });
    setFound([]);
    setWords("");
    setStatus(`Now showing ${town.name}.`);
  };

  const follow = async () => {
    if (whereIAm.following === "refused") return void Linking.openSettings();
    setStatus("Looking...");
    const now = await whereIAm.follow();
    if (!now) {
      return setStatus("Couldn't find where you are. You can choose a place.");
    }
    onChange({ place: null });
    setStatus(`Now showing ${now.name}.`);
  };

  const find = async () => {
    if (!words.trim()) return;
    setStatus("Looking...");
    setFound([]);
    try {
      const places = await findPlaces(words.trim());
      if (places.length === 1) return choose(places[0]);
      setFound(places);
      setStatus(
        places.length > 0
          ? "Which one is it?"
          : "No place found with that name.",
      );
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <>
      <Card title="Your place" description={aboutPlace(place)}>
        <Words>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own, and only this one knows
          yours.
        </Words>
        <View style={styles.find}>
          <Input
            value={words}
            onChangeText={setWords}
            onSubmitEditing={() => void find()}
            returnKeyType="search"
            placeholder="Type a suburb, town or city"
            accessibilityLabel="Type a suburb, town or city"
            maxLength={80}
            style={styles.fill}
          />
          <Button onPress={() => void find()}>Find</Button>
        </View>
        {status !== "" && (
          <Words accessibilityLiveRegion="polite">{status}</Words>
        )}
        {found.map((town) => (
          <Button key={town.name} kind="outline" onPress={() => choose(town)}>
            {town.name}
          </Button>
        ))}
        {(preferences.place || whereIAm.following !== "on") && (
          <>
            <Button kind="outline" onPress={() => void follow()}>
              {whereIAm.following === "refused"
                ? "Allow location in settings"
                : "Use where I am"}
            </Button>
            <Words muted>
              Only your rough position, and only while the app is open.
            </Words>
          </>
        )}
      </Card>
      {towns.length > 0 && (
        <Card
          title="Or pick a town near you"
          description="These are the biggest towns in your country. The closest one is fine."
        >
          <ChoicePills
            options={towns.map(({ name }) => ({ id: name, name }))}
            value={preferences.place?.name}
            onChange={(name) => {
              const town = towns.find((each) => each.name === name);
              if (town) choose(town);
            }}
          />
        </Card>
      )}
    </>
  );
}

function AccountSettings({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  const openSite = useOpenSite();
  return (
    <Card
      title="Your sign-in"
      description="Turn two-step sign-in on or off, or remove passkeys."
    >
      <View>
        <ActionRow
          icon={CircleUser}
          label="Keep your sign-in safe"
          onPress={() => openSite({ title: "Your sign-in", path: "/profile" })}
        />
        <ActionRow
          icon={LogOut}
          label="Sign out of this family"
          destructive
          onPress={() => {
            setFailed(false);
            onSignOut().catch(() => setFailed(true));
          }}
        />
      </View>
      {failed && (
        <Words accessibilityRole="alert">
          Couldn&apos;t sign out. Try again.
        </Words>
      )}
    </Card>
  );
}

const EMAIL = siteConfig.supportEmail;
const DELETE_ACCOUNT = "Please delete my account";

/** Opens the person's own email app. Nothing is sent before they send it. */
function ContactCard() {
  const [failed, setFailed] = useState(false);
  const write = (subject?: string) => {
    setFailed(false);
    const about = subject ? `?subject=${encodeURIComponent(subject)}` : "";
    Linking.openURL(`mailto:${EMAIL}${about}`).catch(() => setFailed(true));
  };
  return (
    <Card
      title="Write to us"
      description={`We are at ${EMAIL}. When you ask us to delete your account, we do it within 30 days.`}
    >
      <View>
        <ActionRow
          icon={Mail}
          label="Ask us something"
          onPress={() => write()}
        />
        <ActionRow
          icon={UserX}
          label="Ask us to delete my account"
          onPress={() => write(DELETE_ACCOUNT)}
        />
      </View>
      {failed && (
        <Words accessibilityRole="alert">
          Couldn&apos;t open an email app. Write to {EMAIL} from another device,
          with &quot;{DELETE_ACCOUNT}&quot; as the subject if that is what you
          want.
        </Words>
      )}
    </Card>
  );
}

export function ProfileScreen({
  wide,
  preferences,
  status,
  room,
  place,
  whereIAm,
  onChange,
  onSignOut,
}: ChangeProps &
  StatusProps & {
    wide: boolean;
    place: Place;
    whereIAm: WhereIAm;
    onSignOut: () => Promise<void>;
  }) {
  const colours = useColours();
  const openSite = useOpenSite();
  const [section, setSection] = useState<Section>("you");

  const pages: Record<Section, ReactNode> = {
    you: (
      <>
        <YouCard status={status} room={room} />
        <AccountSettings onSignOut={onSignOut} />
        <ContactCard />
      </>
    ),
    display: <DisplaySettings preferences={preferences} onChange={onChange} />,
    weather: (
      <WeatherSettings
        preferences={preferences}
        place={place}
        whereIAm={whereIAm}
        onChange={onChange}
      />
    ),
    more: (
      <Card title="More">
        <View>
          <ActionRow
            icon={CircleHelp}
            label="Help"
            onPress={() => openSite({ title: "Help", path: "/help" })}
          />
          <ActionRow
            icon={TrendingUp}
            label="Stocks and exchange rates"
            onPress={() =>
              openSite({ title: "Stocks and exchange rates", path: "/stocks" })
            }
          />
          <ActionRow
            icon={ShieldCheck}
            label="Privacy policy"
            onPress={() =>
              openSite({ title: "Privacy policy", path: "/privacy" })
            }
          />
        </View>
      </Card>
    ),
  };

  const sections = SECTIONS.map(({ id, label, icon: Shape }) => {
    const active = id === section;
    return (
      <Pressable
        key={id}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => setSection(id)}
        style={[styles.section, active && { backgroundColor: colours.open }]}
      >
        <Shape size={20} color={active ? colours.text : colours.muted} />
        <Words muted={!active}>{label}</Words>
      </Pressable>
    );
  });

  return (
    <View style={styles.page}>
      <View style={styles.title}>
        <PageTitle>Profile</PageTitle>
      </View>
      <View style={[styles.fill, wide && styles.columns]}>
        {wide ? (
          <View accessibilityRole="tablist" style={styles.list}>
            {sections}
          </View>
        ) : (
          <ScrollView
            horizontal
            accessibilityRole="tablist"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.strip}
            style={styles.stripBox}
          >
            {sections}
          </ScrollView>
        )}
        <ScrollView
          key={section}
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.cards}
        >
          {pages[section]}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: 960, alignSelf: "center" },
  title: { paddingHorizontal: 20, paddingVertical: 12 },
  columns: { flexDirection: "row" },
  list: { width: 220, gap: 8, paddingLeft: 20 },
  stripBox: { flexGrow: 0 },
  strip: { gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  section: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cards: { gap: 20, paddingHorizontal: 20, paddingBottom: 32 },
  find: { flexDirection: "row", alignItems: "center", gap: 12 },
});
