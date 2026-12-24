import {
  BookOpen,
  CloudSun,
  Download,
  MessageCircle,
  Palette,
  ShieldCheck,
  User,
} from "../icons";
import type { Open, ProfileTab } from "./navigation";
import { Columns, OwnPage, Section, type PersonProps } from "./own-page";
import { SettingsLinkRow } from "./parts";
import { useOpenSite } from "./site-page";
import { WhoIsIn } from "./status-cards";

/** The website's Profile (components/profile/profile-page.tsx), in the same words. */

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "you", label: "You" },
  { id: "family", label: "My family" },
];

function You({
  person,
  place,
  onOpen,
}: {
  person: PersonProps;
  place: string;
  onOpen: Open;
}) {
  const openSite = useOpenSite();
  return (
    <Columns>
      <Section title="Your details">
        <SettingsLinkRow
          icon={User}
          label="Your name"
          value={person.status.data?.name}
          onPress={() => openSite({ title: "Your name", path: "/profile" })}
        />
        <SettingsLinkRow
          icon={CloudSun}
          label="Place for the weather"
          value={place}
          onPress={() => onOpen("settings", "weather")}
        />
        <SettingsLinkRow
          icon={ShieldCheck}
          label="How you sign in"
          onPress={() => onOpen("settings", "security")}
        />
      </Section>
      <Section title="Apps">
        <SettingsLinkRow
          icon={Download}
          label="Install on another device"
          value="Phone, tablet or TV"
          onPress={() =>
            openSite({ title: "Install on another device", path: "/install" })
          }
        />
      </Section>
    </Columns>
  );
}

function MyFamily({ person, onOpen }: { person: PersonProps; onOpen: Open }) {
  const openSite = useOpenSite();
  return (
    <Columns>
      <WhoIsIn {...person} />
      <Section title={person.status.data?.familyName ?? "Together"}>
        <SettingsLinkRow
          icon={MessageCircle}
          label="Chat and board"
          onPress={() => onOpen("family")}
        />
        <SettingsLinkRow
          icon={Palette}
          label="Your family's themes"
          onPress={() => onOpen("themes")}
        />
        <SettingsLinkRow
          icon={BookOpen}
          label="How family messages work"
          onPress={() =>
            openSite({ title: "Help", path: "/help/family-messages" })
          }
        />
      </Section>
    </Columns>
  );
}

export function ProfileScreen({
  tab,
  person,
  place,
  onOpen,
}: {
  tab: ProfileTab;
  person: PersonProps;
  /** Where the weather is for. */
  place: string;
  onOpen: Open;
}) {
  return (
    <OwnPage
      view="profile"
      person={person}
      tabs={TABS}
      tab={tab}
      onTab={(next) => onOpen("profile", next)}
      onSwitch={() => onOpen("settings")}
    >
      {tab === "you" ? (
        <You person={person} place={place} onOpen={onOpen} />
      ) : (
        <MyFamily person={person} onOpen={onOpen} />
      )}
    </OwnPage>
  );
}
