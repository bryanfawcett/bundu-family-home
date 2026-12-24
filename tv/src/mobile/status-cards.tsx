import { StyleSheet, View } from "react-native";
import type { FamilyRoomView } from "../../../lib/family/messages";
import type { FamilyStatus } from "../../../lib/family/status-type";
import { useColours } from "./look";
import { SettingsLinkRow, Card, Words } from "./parts";
import { useOpenSite } from "./site-page";
import { BookOpen } from "../icons";

/**
 * Who is signed in here and who is in their family, as on the website
 * (components/family/family-status.tsx), in the same words.
 */

export interface StatusProps {
  status: { data: FamilyStatus | null; failed: boolean };
  room: FamilyRoomView | null;
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <View accessible>
      <Words muted>{label}</Words>
      <Words bold>{children}</Words>
    </View>
  );
}

/** Once someone is in, the family's own circle knows best. */
export function whoIs({ status: { data }, room }: StatusProps) {
  const joined = room?.me.joined ? room : undefined;
  return {
    name:
      joined?.circle.find(({ id }) => id === joined.me.id)?.name ??
      data?.name ??
      undefined,
    isParent: joined ? joined.me.isGuardian : (data?.isParent ?? false),
  };
}

function YouCard({ status, room }: StatusProps) {
  const { data, failed } = status;
  const { name, isParent } = whoIs({ status, room });
  if (!data) {
    return (
      <Card title="You">
        <Words>
          {failed
            ? "Who is signed in can't be shown right now."
            : "Looking up who is signed in"}
        </Words>
      </Card>
    );
  }
  return (
    <Card title="You">
      {name && <Fact label="Name">{name}</Fact>}
      <Fact label="Signed in as">
        {data.email ?? "Can't be shown right now"}
      </Fact>
      {data.familyName && <Fact label="Family">{data.familyName}</Fact>}
      <Fact label="Role">{isParent ? "Parent" : "Family member"}</Fact>
      <Words>
        {isParent
          ? "You can take down anyone's message, and turn writing off for someone."
          : "Are you a parent? Ask the person who set up your family to make you one."}
      </Words>
    </Card>
  );
}

export function WhoIsIn({ status, room }: StatusProps) {
  const colours = useColours();
  const here = room?.me.joined
    ? room.circle.map(({ name }) => name)
    : status.data?.here;
  const waiting = status.data?.waiting ?? [];
  if (!here) return null;
  return (
    <Card title="Who is in">
      {here.length === 0 && (
        <Words>Nobody yet. A parent goes first, then everyone else.</Words>
      )}
      <View style={styles.names}>
        {here.map((name, i) => (
          <Words
            key={i}
            style={[
              styles.name,
              {
                borderColor: colours.controlBorder,
                backgroundColor: colours.background,
              },
            ]}
          >
            {name}
          </Words>
        ))}
      </View>
      {waiting.length > 0 && <Words>Waiting: {waiting.join(", ")}</Words>}
    </Card>
  );
}

export function StatusCards(props: StatusProps) {
  const openSite = useOpenSite();
  return (
    <>
      <YouCard {...props} />
      <WhoIsIn {...props} />
      <Card title="More">
        <SettingsLinkRow
          icon={BookOpen}
          label="How family messages work"
          onPress={() =>
            openSite({ title: "Help", path: "/help/family-messages" })
          }
        />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  names: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  name: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
