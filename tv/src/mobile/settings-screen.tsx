import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { siteConfig } from "../../../lib/data/site";
import { DELETION, deletionDays } from "../../../lib/family/deletion";
import { APP_WIDGETS } from "../../../lib/signage/widgets";
import { THEMES } from "../../../lib/themes";
import type { Place } from "../apple/preferences";
import {
  Ban,
  Bell,
  BookOpen,
  CloudSun,
  Download,
  Key,
  LayoutGrid,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Palette,
  ShieldCheck,
  TrendingUp,
  UserX,
} from "../icons";
import { CLOCK_FORMATS, usePlaceChoice, type ChangeProps } from "../settings";
import { WidgetsPage } from "./widgets/widget-settings";
import type { FamilyDay } from "./widgets/facts";
import type { WidgetSettings } from "./widgets/use-widgets";
import { NotificationsPage } from "./notification-settings";
import type { NotificationSettings } from "./use-notifications";
import { DeleteAccount } from "./delete-account";
import type { Open, Part, SettingsPart, SettingsTab } from "./navigation";
import { Columns, OwnPage, Section, type PersonProps } from "./own-page";
import {
  Button,
  Card,
  ChoicePills,
  Input,
  SettingsLinkRow,
  ToggleRow,
  Words,
} from "./parts";
import { useOpenSite } from "./site-page";
import type { Change } from "./use-family";
import type { WhereIAm } from "./use-where-i-am";

/** The website's Settings (components/settings/settings-page.tsx), in the same words. */

/** What the part of an address or a link is, when it is one of these. */
export const settingsPart = (part?: Part): SettingsPart =>
  part === "privacy" ||
  part === "security" ||
  part === "display" ||
  part === "notifications" ||
  part === "widgets" ||
  part === "weather" ||
  part === "delete-account"
    ? part
    : "general";

/** What a row opens, and the tab that row is on. */
const SECTIONS: Partial<
  Record<SettingsPart, { tab: SettingsTab; title: string }>
> = {
  display: { tab: "general", title: "Display" },
  weather: { tab: "general", title: "Weather" },
  notifications: { tab: "general", title: "Notifications" },
  widgets: { tab: "general", title: "Home screen widgets" },
  "delete-account": { tab: "privacy", title: DELETION.title },
};

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Security" },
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
          {APP_WIDGETS.map(({ id, label, description }) => (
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
  const { towns, ownPlaces, words, setWords, found, status, ...finder } =
    usePlaceChoice(place, onChange, whereIAm.following !== "on");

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
        {ownPlaces.map(({ name, choose }) => (
          <Button key={name} kind="outline" onPress={choose}>
            {name}
          </Button>
        ))}
        {(preferences.place || !whereIAm.place) && (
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

const EMAIL = siteConfig.supportEmail;

/** Opens the person's own email app. Nothing is sent before they send it. */
function Contact() {
  const [failed, setFailed] = useState(false);
  return (
    <Section title="Write to us" description={`We are at ${EMAIL}.`}>
      <SettingsLinkRow
        icon={Mail}
        label="Ask us something"
        onPress={() => {
          setFailed(false);
          Linking.openURL(`mailto:${EMAIL}`).catch(() => setFailed(true));
        }}
      />
      {failed && (
        <Words accessibilityRole="alert">
          Couldn&apos;t open an email app. Write to {EMAIL} from another device.
        </Words>
      )}
    </Section>
  );
}

function General({
  preferences,
  place,
  notifications,
  day,
  onOpen,
  onSignOut,
}: {
  preferences: ChangeProps["preferences"];
  place: Place;
  notifications: NotificationSettings;
  day: FamilyDay;
  onOpen: Open;
  onSignOut: () => Promise<void>;
}) {
  const openSite = useOpenSite();
  return (
    <Columns>
      <Section title="This device">
        <SettingsLinkRow
          icon={Palette}
          label="Theme"
          value={
            THEMES.find(({ id }) => id === preferences.theme)?.name ??
            "One of your family's"
          }
          onPress={() => onOpen("themes")}
        />
        <SettingsLinkRow
          icon={Monitor}
          label="Display"
          value={
            preferences.clockFormat === "24h"
              ? "24-hour clock"
              : "12-hour clock"
          }
          onPress={() => onOpen("settings", "display")}
        />
        <SettingsLinkRow
          icon={CloudSun}
          label="Weather"
          value={place.name}
          onPress={() => onOpen("settings", "weather")}
        />
        <SettingsLinkRow
          icon={LayoutGrid}
          label="Home screen widgets"
          value={`Counting down to ${day.name}`}
          onPress={() => onOpen("settings", "widgets")}
        />
        {notifications.isPossible && (
          <SettingsLinkRow
            icon={Bell}
            label="Notifications"
            value={
              notifications.choices && !notifications.isRefused ? "On" : "Off"
            }
            onPress={() => onOpen("settings", "notifications")}
          />
        )}
      </Section>
      <Section title="More">
        <SettingsLinkRow
          icon={Download}
          label="Install on another device"
          onPress={() =>
            openSite({ title: "Install on another device", path: "/install" })
          }
        />
        <SettingsLinkRow
          icon={TrendingUp}
          label="Stocks and exchange rates"
          onPress={() =>
            openSite({ title: "Stocks and exchange rates", path: "/stocks" })
          }
        />
        <SettingsLinkRow
          icon={BookOpen}
          label="Help"
          onPress={() => openSite({ title: "Help", path: "/help" })}
        />
        <SignOutRow onSignOut={onSignOut} />
      </Section>
    </Columns>
  );
}

function Privacy({
  askedToDelete,
  onOpen,
}: {
  askedToDelete?: string | null;
  onOpen: Open;
}) {
  const openSite = useOpenSite();
  return (
    <Columns>
      <Section
        title="Your family's privacy"
        description="Only people a parent added can see the family's messages."
      >
        <SettingsLinkRow
          icon={Ban}
          label="People you blocked"
          value="Under People in the family chat"
          onPress={() => onOpen("family", "people")}
        />
        <SettingsLinkRow
          icon={MessageCircle}
          label="Who can read what you write"
          onPress={() =>
            openSite({ title: "Help", path: "/help/family-messages" })
          }
        />
        <SettingsLinkRow
          icon={ShieldCheck}
          label="Privacy policy"
          onPress={() =>
            openSite({ title: "Privacy policy", path: "/privacy" })
          }
        />
      </Section>
      <View style={styles.sections}>
        <Section title="Your account">
          <SettingsLinkRow
            icon={UserX}
            label={DELETION.title}
            value={
              askedToDelete
                ? `Asked on ${deletionDays(askedToDelete).asked}`
                : undefined
            }
            onPress={() => onOpen("settings", "delete-account")}
          />
        </Section>
        <Contact />
      </View>
    </Columns>
  );
}

function Security() {
  const openSite = useOpenSite();
  const open = (part: string) =>
    openSite({ title: "Your sign-in", path: `/settings#${part}` });
  return (
    <Section title="Signing in">
      <SettingsLinkRow
        icon={ShieldCheck}
        label="Two-step sign-in"
        value="A second check when you sign in"
        onPress={() => open("two-step")}
      />
      <SettingsLinkRow
        icon={Key}
        label="Passkeys"
        value="Your face, fingerprint or device PIN"
        onPress={() => open("passkeys")}
      />
    </Section>
  );
}

export function SettingsScreen({
  part,
  person,
  preferences,
  place,
  whereIAm,
  notifications,
  widgets,
  family,
  onOpen,
  onChange,
  onSignOut,
}: ChangeProps & {
  part: SettingsPart;
  person: PersonProps;
  place: Place;
  whereIAm: WhereIAm;
  notifications: NotificationSettings;
  widgets: WidgetSettings;
  family: { change: Change; onRetry: () => void };
  onOpen: Open;
  onSignOut: () => Promise<void>;
}) {
  const section = SECTIONS[part];
  return (
    <OwnPage
      view="settings"
      person={person}
      tabs={TABS}
      tab={section?.tab ?? (part as SettingsTab)}
      section={section?.title}
      onTab={(tab) => onOpen("settings", tab)}
      onSwitch={() => onOpen("profile")}
    >
      {part === "display" ? (
        <DisplaySettings preferences={preferences} onChange={onChange} />
      ) : part === "weather" ? (
        <WeatherSettings
          preferences={preferences}
          place={place}
          whereIAm={whereIAm}
          onChange={onChange}
        />
      ) : part === "widgets" ? (
        <WidgetsPage widgets={widgets} />
      ) : part === "notifications" ? (
        <NotificationsPage
          notifications={notifications}
          clockFormat={preferences.clockFormat}
        />
      ) : part === "privacy" ? (
        <Privacy
          askedToDelete={person.status.data?.askedToDelete}
          onOpen={onOpen}
        />
      ) : part === "delete-account" ? (
        <DeleteAccount status={person.status} {...family} />
      ) : part === "security" ? (
        <Security />
      ) : (
        <General
          preferences={preferences}
          place={place}
          notifications={notifications}
          day={widgets.day}
          onOpen={onOpen}
          onSignOut={onSignOut}
        />
      )}
    </OwnPage>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sections: { gap: 28 },
  find: { flexDirection: "row", alignItems: "center", gap: 12 },
});
