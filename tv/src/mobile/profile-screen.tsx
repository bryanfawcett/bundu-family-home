import { useState } from "react";
import type { OwnAddresses } from "../../../lib/family/address-types";
import { MAX_NAME_LENGTH } from "../../../lib/family/names";
import { useRefreshed } from "../apple/use-refreshed";
import {
  BookOpen,
  CloudSun,
  Download,
  House,
  MessageCircle,
  Palette,
  ShieldCheck,
  User,
} from "../icons";
import { Addresses, addressesValue } from "./addresses";
import { fetchAddresses } from "./api";
import type { Open, ProfilePart, ProfileTab, Part } from "./navigation";
import { Columns, OwnPage, Section, type PersonProps } from "./own-page";
import { Button, Card, Input, Problem, SettingsLinkRow, Words } from "./parts";
import { useOpenSite } from "./site-page";
import { WhoIsIn, whoIs } from "./status-cards";
import { useChange, type Change } from "./use-family";

/** The website's Profile (components/profile/profile-page.tsx), in the same words. */

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "you", label: "You" },
  { id: "family", label: "My family" },
];

const PARTS: ProfilePart[] = ["you", "family", "name", "addresses"];
const REFRESH_MS = 30 * 60_000;

/** The first part, unless it is another one of the profile. */
export const profilePart = (part?: Part) =>
  PARTS.find((one) => one === part) ?? "you";

function You({
  person,
  addresses,
  place,
  onOpen,
}: {
  person: PersonProps;
  addresses: OwnAddresses | null;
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
          value={whoIs(person).name}
          onPress={() => onOpen("profile", "name")}
        />
        {/* A child has none. */}
        {addresses?.canSave && (
          <SettingsLinkRow
            icon={House}
            label="Home and work address"
            value={addressesValue(addresses)}
            onPress={() => onOpen("profile", "addresses")}
          />
        )}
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

/** One name for the family and for every Mukoko app. */
function NameForm({
  current,
  change,
  onSaved,
}: {
  current?: string;
  change: Change;
  onSaved: () => void;
}) {
  const { busy, problem, run } = useChange(change);
  /** Null until they type, so the name they have now can still arrive. */
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? current ?? "";
  const disabled = busy || !name.trim();
  const save = async () => {
    if (!disabled && (await run("PUT", "name", { name }))) onSaved();
  };
  return (
    <Card>
      <Words>Your family and your other Mukoko apps use this name.</Words>
      <Input
        accessibilityLabel="Your name"
        autoComplete="name"
        returnKeyType="done"
        maxLength={MAX_NAME_LENGTH}
        value={name}
        onChangeText={setTyped}
        onSubmitEditing={() => void save()}
      />
      <Problem>{problem}</Problem>
      <Button disabled={disabled} onPress={() => void save()}>
        {busy ? "Saving..." : "Save"}
      </Button>
    </Card>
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
  part,
  person,
  place,
  change,
  onError,
  onOpen,
  onNamed,
}: {
  part: ProfilePart;
  person: PersonProps;
  /** Where the weather is for. */
  place: string;
  change: Change;
  onError: (error: unknown) => void;
  onOpen: Open;
  /** They have another name now. */
  onNamed: () => void;
}) {
  const { data } = useRefreshed(fetchAddresses, REFRESH_MS, onError);
  /** What they changed since that answer. */
  const [changed, setChanged] = useState<Partial<OwnAddresses>>({});
  const addresses = data && { ...data, ...changed };
  // Nothing to show there without them.
  const shown = part === "addresses" && !addresses?.canSave ? "you" : part;
  return (
    <OwnPage
      view="profile"
      person={person}
      tabs={TABS}
      tab={shown === "family" ? "family" : "you"}
      section={
        shown === "name"
          ? "Your name"
          : shown === "addresses"
            ? "Home and work"
            : undefined
      }
      onTab={(next) => onOpen("profile", next)}
      onSwitch={() => onOpen("settings")}
    >
      {shown === "name" ? (
        <NameForm
          current={whoIs(person).name}
          change={change}
          onSaved={() => {
            onNamed();
            onOpen("profile");
          }}
        />
      ) : shown === "addresses" && addresses ? (
        <Addresses
          own={addresses}
          change={change}
          onAddress={(kind, address) =>
            setChanged((now) => ({ ...now, [kind]: address }))
          }
        />
      ) : shown === "you" ? (
        <You
          person={person}
          addresses={addresses}
          place={place}
          onOpen={onOpen}
        />
      ) : (
        <MyFamily person={person} onOpen={onOpen} />
      )}
    </OwnPage>
  );
}
