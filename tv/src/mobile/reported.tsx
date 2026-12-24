import { StyleSheet, View } from "react-native";
import type { FamilyRoomView, Report } from "../../../lib/family/messages";
import { wordsOf } from "../../../lib/family/messages";
import { useColours } from "./look";
import { Button, Card, Problem, Words } from "./parts";
import { MessagePhoto } from "./photo";
import { useChange, type Change } from "./use-family";
import { namesText } from "./words";

function ReportedMessage({
  report: { kind, messageId, author, by },
  room,
  change,
}: {
  report: Report;
  room: FamilyRoomView;
  change: Change;
}) {
  const colours = useColours();
  const { busy, problem, run } = useChange(change);
  const message = [...room.chat, ...room.notices].find(
    ({ id }) => id === messageId,
  );
  const words = message
    ? wordsOf(message)
    : `It isn't among the messages you can see. It may be older, you may have blocked ${author}, or ${author} removed it.`;
  return (
    <View style={styles.report}>
      <Words>
        {namesText(by)} reported a message from {author}.
      </Words>
      {message && <MessagePhoto message={message} />}
      {words !== "" && (
        <Words style={[styles.message, { backgroundColor: colours.open }]}>
          {words}
        </Words>
      )}
      <Problem>{problem}</Problem>
      <View style={styles.buttons}>
        {message && (
          <Button
            kind="destructive"
            disabled={busy}
            onPress={() =>
              void run("DELETE", `messages?kind=${kind}&id=${messageId}`)
            }
          >
            Remove for everyone
          </Button>
        )}
        <Button
          kind="outline"
          disabled={busy}
          onPress={() => void run("DELETE", `reports?id=${messageId}`)}
        >
          {message ? "Leave it" : "Done"}
        </Button>
      </View>
    </View>
  );
}

/** Messages that someone asked their parents to look at. */
export function Reported({
  room,
  change,
}: {
  room: FamilyRoomView;
  change: Change;
}) {
  if (!room.reports?.length) return null;
  return (
    <Card title="Reported messages">
      {room.reports.map((report) => (
        <ReportedMessage
          key={report.messageId}
          report={report}
          room={room}
          change={change}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  report: { gap: 9 },
  message: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    overflow: "hidden",
  },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
});
