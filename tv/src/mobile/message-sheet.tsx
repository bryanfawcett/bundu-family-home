import { useState } from "react";
import { Linking, Pressable, Share, StyleSheet, View } from "react-native";
import { siteConfig } from "../../../lib/data/site";
import {
  REACTIONS,
  wordsOf,
  type FamilyMessage,
  type FamilyRoomView,
} from "../../../lib/family/messages";
import { reactionsByKey } from "../../../lib/family/reactions";
import { Text } from "../apple/text";
import { Ban, Flag, Reply, Share as ShareIcon, Trash } from "../icons";
import { useColours } from "./look";
import { Button, Problem, SettingsLinkRow, Sheet, Words } from "./parts";
import { useChange, type Change } from "./use-family";
import { namesText } from "./words";

/** What this person may do with a message, and what it asks before doing it. */
type Step = "options" | "remove" | "report" | "block";

export const canRemove = (message: FamilyMessage, { me }: FamilyRoomView) =>
  message.author.id === me.id || me.isGuardian;

export function MessageSheet({
  message,
  room,
  change,
  onReply,
  onClose,
}: {
  message: FamilyMessage;
  room: FamilyRoomView;
  change: Change;
  /** Only in the chat, and only for someone who may write. */
  onReply?: () => void;
  onClose: () => void;
}) {
  const colours = useColours();
  const [step, setStep] = useState<Step>("options");
  const { busy, problem, run } = useChange(change);
  const attempt = async (...args: Parameters<Change>) => {
    if (!busy && (await run(...args))) onClose();
  };
  const back = () => setStep("options");

  if (step === "remove") {
    return (
      <Sheet title="Remove this for everyone?" onClose={onClose}>
        <Problem>{problem}</Problem>
        <View style={styles.buttons}>
          <Button
            kind="destructive"
            disabled={busy}
            onPress={() =>
              void attempt(
                "DELETE",
                `messages?kind=${message.kind}&id=${message.id}`,
              )
            }
            style={styles.button}
          >
            Remove
          </Button>
          <Button kind="outline" onPress={back} style={styles.button}>
            Keep it
          </Button>
        </View>
      </Sheet>
    );
  }

  if (step === "report") {
    const { supportEmail } = siteConfig;
    return (
      <Sheet title="Tell a parent about this?" onClose={onClose}>
        <Words>
          The parents in your family will see this message and that you reported
          it. You won&apos;t see the message any more. {message.author.name}{" "}
          isn&apos;t told.
        </Words>
        <Words>
          If it is about a parent, talk to another grown-up you trust. You can
          also write to{" "}
          <Words
            bold
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL(
                `mailto:${supportEmail}?subject=${encodeURIComponent("Reporting a message")}`,
              ).catch(() => {})
            }
            style={{ color: colours.primary, textDecorationLine: "underline" }}
          >
            {supportEmail}
          </Words>
          , the people who make this app.
        </Words>
        <Problem>{problem}</Problem>
        <View style={styles.buttons}>
          <Button
            disabled={busy}
            onPress={() =>
              void attempt("POST", "reports", {
                kind: message.kind,
                id: message.id,
              })
            }
            style={styles.button}
          >
            Report
          </Button>
          <Button kind="outline" onPress={back} style={styles.button}>
            Go back
          </Button>
        </View>
      </Sheet>
    );
  }

  if (step === "block") {
    const { id, name } = message.author;
    return (
      <Sheet title={`Block ${name}?`} onClose={onClose}>
        <Words>
          You won&apos;t see anything {name} writes. {name} isn&apos;t told, and
          can still read what you write to the family.
        </Words>
        <Words>
          The parents in your family can see that you blocked {name}, and can
          undo it. So can you, under People.
        </Words>
        <Problem>{problem}</Problem>
        <View style={styles.buttons}>
          <Button
            disabled={busy}
            onPress={() => void attempt("POST", "blocks", { id })}
            style={styles.button}
          >
            Block
          </Button>
          <Button kind="outline" onPress={back} style={styles.button}>
            Go back
          </Button>
        </View>
      </Sheet>
    );
  }

  const { me, circle } = room;
  const words = wordsOf(message);
  const mine = message.author.id === me.id;
  const myReaction = message.reactions?.find(({ by }) => by === me.id)?.key;
  return (
    <Sheet
      title={mine ? "Your message" : `Message from ${message.author.name}`}
      onClose={onClose}
    >
      {onReply && (
        <View accessibilityLabel="React" style={styles.reactions}>
          {Object.entries(REACTIONS).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: key === myReaction }}
              disabled={busy}
              onPress={() =>
                void (key === myReaction
                  ? attempt("DELETE", `reactions?messageId=${message.id}`)
                  : attempt("PUT", "reactions", { messageId: message.id, key }))
              }
              style={({ pressed }) => [
                styles.reaction,
                pressed && { backgroundColor: colours.open },
                key === myReaction && { backgroundColor: colours.primary },
              ]}
            >
              <Text maxFontSizeMultiplier={1.3} style={styles.emoji}>
                {key}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {reactionsByKey(message, circle).map(({ key, names }) => (
        <Words key={key}>
          {key} {namesText(names)}
        </Words>
      ))}
      <Problem>{problem}</Problem>
      <View>
        {onReply && (
          <SettingsLinkRow icon={Reply} label="Reply" onPress={onReply} />
        )}
        {words !== "" && (
          <SettingsLinkRow
            icon={ShareIcon}
            label="Copy or share"
            onPress={() =>
              void Share.share({ message: words })
                .then(onClose)
                .catch(() => {})
            }
          />
        )}
        {!mine && !me.isGuardian && (
          <SettingsLinkRow
            icon={Flag}
            label="Report"
            onPress={() => setStep("report")}
          />
        )}
        {!mine && me.joined && (
          <SettingsLinkRow
            icon={Ban}
            label="Block"
            onPress={() => setStep("block")}
          />
        )}
        {canRemove(message, room) && (
          <SettingsLinkRow
            icon={Trash}
            label="Remove"
            tone="danger"
            onPress={() => setStep("remove")}
          />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  button: { flexGrow: 1 },
  reactions: { flexDirection: "row", justifyContent: "space-between" },
  reaction: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
  },
  emoji: { fontSize: 28, lineHeight: 38 },
});
