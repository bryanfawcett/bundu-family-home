import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import Key from "lucide-react-native/icons/key";
import type { FamilyRoomView } from "../../../lib/family/messages";
import type { SealedChat } from "../../../lib/family/sealed/chat";
import type { DeviceKind } from "../../../lib/family/sealed/protocol";
import { fonts, Text } from "../apple/text";
import { whyLocked } from "../seal/words";
import { useColours } from "./look";
import { Button, Card, Problem, Words } from "./parts";
import type { Family } from "./use-family";

/**
 * The locked chat's devices, as on the website (components/family/devices.tsx),
 * in the same words.
 */

const KIND: Record<DeviceKind, string> = {
  phone: "phone",
  tablet: "tablet",
  tv: "TV",
  computer: "computer",
};

function Code({ children }: { children: string }) {
  return (
    <Text selectable style={[styles.code, { color: useColours().text }]}>
      {children}
    </Text>
  );
}

function useAct(act: Family["act"]) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (change: (chat: SealedChat) => Promise<void>) => {
    setBusy(true);
    setProblem("");
    try {
      await act(change);
    } catch {
      setProblem("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, problem };
}

interface Props {
  room: FamilyRoomView;
  act: Family["act"];
}

/** On a device that can't read the locked chat yet: why, and its code. */
export function ThisDevice({ room, act }: Props) {
  const colours = useColours();
  const { run, busy, problem } = useAct(act);
  const { words, code, isOut } = whyLocked(room.seal);
  return (
    <Card>
      <Key size={26} color={colours.primary} />
      <Words accessibilityLiveRegion="polite">{words}</Words>
      {code && <Code>{code}</Code>}
      {isOut && (
        <Button
          disabled={busy}
          onPress={() => void run((chat) => chat.askAgain())}
        >
          Ask to come back in
        </Button>
      )}
      <Problem>{problem}</Problem>
    </Card>
  );
}

/** Which devices can read the locked chat. A parent lets them in and out. */
export function Devices({ room, act }: Props) {
  const { run, busy, problem } = useAct(act);
  const { seal, me, circle } = room;
  if (!seal) return null;
  const person = seal.me.person;
  const canChange = me.isGuardian && seal.isIn;
  const nameOf = (id: string, kind: DeviceKind) => {
    const name = circle.find((member) => member.id === id)?.name;
    return name ? `${name}'s ${KIND[kind]}` : `A ${KIND[kind]}`;
  };
  const sure = (
    question: string,
    details: string | undefined,
    yes: string,
    change: (chat: SealedChat) => Promise<void>,
  ) =>
    Alert.alert(question, details, [
      { text: "Cancel", style: "cancel" },
      { text: yes, style: "destructive", onPress: () => void run(change) },
    ]);

  return (
    <Card title="Devices in the locked chat">
      <Words>
        Chat messages are locked on the device that writes them, and only these
        devices can open them. The board is not locked.
      </Words>
      <Problem>{problem}</Problem>
      {canChange &&
        seal.asking.map((asking) => (
          <View key={asking.device} style={styles.asking}>
            <Words bold>
              {nameOf(asking.person, asking.kind)} asks to come in
            </Words>
            <Code>{asking.code}</Code>
            <Words>
              Let it in only if you see the same code on that device&apos;s
              screen.
            </Words>
            <Button
              disabled={busy}
              onPress={() => void run((chat) => chat.letIn([asking], person))}
            >
              The codes match, let it in
            </Button>
          </View>
        ))}
      {seal.isIn ? (
        seal.devices.map((device) => {
          const isThis = device.device === seal.me.device;
          const name = nameOf(device.person, device.kind);
          return (
            <View key={device.device} style={styles.device}>
              <Words style={styles.fill}>
                {isThis ? `${name} (this one)` : name}
              </Words>
              {canChange && !isThis && (
                <Button
                  kind="outline"
                  disabled={busy}
                  accessibilityLabel={`Take out ${name}`}
                  onPress={() =>
                    sure(`Take out ${name}?`, undefined, "Take out", (chat) =>
                      chat.takeOut([device], person),
                    )
                  }
                >
                  Take out
                </Button>
              )}
            </View>
          );
        })
      ) : (
        <ThisDevice room={room} act={act} />
      )}
      {seal.familyCode && (
        <View style={styles.asking}>
          <Words>
            Every device in the chat shows the same family code. If one shows
            another, tell a parent.
          </Words>
          <Code>{seal.familyCode}</Code>
        </View>
      )}
      {me.isGuardian && !seal.isIn && seal.isStarted && (
        <View style={styles.asking}>
          <Words>No parent&apos;s device left that can let this one in?</Words>
          <Button
            kind="outline"
            disabled={busy}
            onPress={() =>
              sure(
                "Start the locked chat over?",
                "Every device has to be let in again, and older locked messages stay only where they were already read.",
                "Start over",
                (chat) => chat.startOver(person),
              )
            }
          >
            Start the locked chat over
          </Button>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  code: { fontSize: 20, lineHeight: 30, fontFamily: fonts.semibold },
  asking: { gap: 9 },
  device: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
});
