import { useContext, useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { siteConfig } from "../../../lib/data/site";
import { WIDGETS } from "../../../lib/signage/widgets";
import type { Place } from "../apple/preferences";
import { CLOCK_FORMATS, usePlaceChoice, type ChangeProps } from "../settings";
import type { ProfileSection } from "./navigation";
import {
  SettingsLinkRow,
  Button,
  Card,
  ChoicePills,
  Input,
  FootContext,
  PageTitle,
  ToggleRow,
  Words,
} from "./parts";
import { useOpenSite } from "./site-page";
import { useColours } from "./look";
import { YouCard, type StatusProps } from "./status-cards";
import type { WhereIAm } from "./use-where-i-am";
import {
  BookOpen,
  CloudSun,
  Info,
  LogOut,
  Mail,
  Monitor,
  ShieldCheck,
  TrendingUp,
  User,
  UserX,
  type Icon,
} from "../icons";

/**
 * Who is signed in, and the settings of this phone or tablet, on Mzizi's
 * standard settings page.
 */
const SECTIONS: { id: ProfileSection; label: string; icon: Icon }[] = [
  { id: "you", label: "You", icon: User },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "more", label: "More", icon: Info },
];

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
          {WIDGETS.map(({ id, label, description }) => (
            <ToggleRow
              key={id}
              label={label}
              description={description}
              checked={preferences[id]}
              onChange={() => onChange({ [id]: !preferences[id] })}
            />
          ))}
        </View>
      </Card>
      <Card title="Screen">
        <ToggleRow
          label="Keep the screen on"
          checked={preferences.keepScreenOn}
          description="For a tablet that stands in the kitchen. It uses more battery."
          onChange={() => onChange({ keepScreenOn: !preferences.keepScreenOn })}
        />
      </Card>
    </>
  );
}

function WeatherSettings({
  preferences,
  place,
  whereIAm,
  onChange,
}: ChangeProps & { place: Place; whereIAm: WhereIAm }) {
  const { towns, words, setWords, found, status, ...finder } = usePlaceChoice(
    place,
    onChange,
  );

  const follow = async () => {
    if (whereIAm.following === "refused") return void Linking.openSettings();
    finder.say("Looking...");
    const now = await whereIAm.follow();
    if (!now) {
      return finder.say("Couldn't find where you are. You can choose a place.");
    }
    onChange({ place: null });
    finder.say(`Now showing ${now.name}.`);
  };

  return (
    <>
      <Card title="Your place" description={finder.about}>
        <Words>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own, and only this one knows
          yours.
        </Words>
        <View style={styles.find}>
          <Input
            value={words}
            onChangeText={setWords}
            onSubmitEditing={finder.find}
            returnKeyType="search"
            placeholder="Type a suburb, town or city"
            accessibilityLabel="Type a suburb, town or city"
            maxLength={80}
            style={styles.fill}
          />
          <Button onPress={finder.find}>Find</Button>
        </View>
        {status !== "" && (
          <Words accessibilityLiveRegion="polite">{status}</Words>
        )}
        {found.map((town) => (
          <Button
            key={town.name}
            kind="outline"
            onPress={() => finder.choose(town)}
          >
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
              if (town) finder.choose(town);
            }}
          />
        </Card>
      )}
    </>
  );
}

/** Also at the foot of the sidebar. */
export function SignOutRow({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <SettingsLinkRow
        icon={LogOut}
        label="Sign out of this family"
        tone="danger"
        onPress={() => {
          setFailed(false);
          onSignOut().catch(() => setFailed(true));
        }}
      />
      {failed && (
        <Words accessibilityRole="alert">
          Couldn&apos;t sign out. Try again.
        </Words>
      )}
    </>
  );
}

function AccountSettings({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const openSite = useOpenSite();
  return (
    <Card
      title="Your sign-in"
      description="Turn two-step sign-in on or off, or remove passkeys."
    >
      <View>
        <SettingsLinkRow
          icon={User}
          label="Keep your sign-in safe"
          onPress={() => openSite({ title: "Your sign-in", path: "/profile" })}
        />
        <SignOutRow onSignOut={onSignOut} />
      </View>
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
        <SettingsLinkRow
          icon={Mail}
          label="Ask us something"
          onPress={() => write()}
        />
        <SettingsLinkRow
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
  section,
  onSection,
  onChange,
  onSignOut,
}: ChangeProps &
  StatusProps & {
    wide: boolean;
    place: Place;
    whereIAm: WhereIAm;
    section: ProfileSection;
    onSection: (section: ProfileSection) => void;
    onSignOut: () => Promise<void>;
  }) {
  const colours = useColours();
  const openSite = useOpenSite();
  const paddingBottom = useContext(FootContext);

  const pages: Record<ProfileSection, ReactNode> = {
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
          <SettingsLinkRow
            icon={BookOpen}
            label="Help"
            onPress={() => openSite({ title: "Help", path: "/help" })}
          />
          <SettingsLinkRow
            icon={TrendingUp}
            label="Stocks and exchange rates"
            onPress={() =>
              openSite({ title: "Stocks and exchange rates", path: "/stocks" })
            }
          />
          <SettingsLinkRow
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
        onPress={() => onSection(id)}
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
          contentContainerStyle={[styles.cards, { paddingBottom }]}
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
  title: { paddingHorizontal: 17, paddingTop: 28, paddingBottom: 14 },
  columns: { flexDirection: "row" },
  list: { width: 220, gap: 8, paddingLeft: 17 },
  stripBox: { flexGrow: 0 },
  strip: { gap: 7, paddingHorizontal: 17, paddingBottom: 14 },
  section: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cards: { gap: 21, paddingHorizontal: 17 },
  find: { flexDirection: "row", alignItems: "center", gap: 12 },
});
