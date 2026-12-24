import { StyleSheet, View } from "react-native";
import type { FamilyRoomView } from "../../../lib/family/messages";
import { Button, Card, Problem, Words } from "./parts";
import { useChange, type Change } from "./use-family";

interface Row {
  text: string;
  /** What the button does, for a screen reader. */
  label: string;
  path: string;
}

function BlockList({
  title,
  description,
  rows,
  change,
}: {
  title: string;
  description: string;
  rows: Row[];
  change: Change;
}) {
  const { busy, problem, run } = useChange(change);
  if (rows.length === 0) return null;
  return (
    <Card title={title} description={description}>
      <Problem>{problem}</Problem>
      {rows.map(({ text, label, path }) => (
        <View key={label} style={styles.row}>
          <Words style={styles.fill}>{text}</Words>
          <Button
            kind="outline"
            accessibilityLabel={label}
            disabled={busy}
            onPress={() => void run("DELETE", path)}
          >
            Unblock
          </Button>
        </View>
      ))}
    </Card>
  );
}

/** Who this person has blocked, and for a parent who the others have. */
export function Blocked({
  room: { blocked = [], blocks = [], circle },
  change,
}: {
  room: FamilyRoomView;
  change: Change;
}) {
  return (
    <>
      <BlockList
        title="People you blocked"
        description="You don't see what they write."
        rows={circle
          .filter(({ id }) => blocked.includes(id))
          .map(({ id, name }) => ({
            text: name,
            label: `Unblock ${name}`,
            path: `blocks?id=${encodeURIComponent(id)}`,
          }))}
        change={change}
      />
      <BlockList
        title="Who blocked whom"
        description="Something may have happened between them, so talk to them before you undo it."
        rows={blocks.map(({ by, person }) => ({
          text: `${by.name} blocked ${person.name}`,
          label: `Unblock ${person.name} for ${by.name}`,
          path: `blocks?id=${encodeURIComponent(person.id)}&by=${encodeURIComponent(by.id)}`,
        }))}
        change={change}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
