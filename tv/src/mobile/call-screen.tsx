import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  AppState,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { RTCView } from "react-native-webrtc";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Camera from "lucide-react-native/icons/camera";
import CameraOff from "lucide-react-native/icons/camera-off";
import Mic from "lucide-react-native/icons/mic";
import MicOff from "lucide-react-native/icons/mic-off";
import PhoneOff from "lucide-react-native/icons/phone-off";
import {
  CallClient,
  EMPTY_CALL,
  type CallStatus,
} from "../../../lib/calls/client";
import {
  gridColumns,
  MAX_NAME_LENGTH,
  type CallPerson,
} from "../../../lib/calls/protocol";
import { CALL_PROBLEMS } from "../../../lib/calls/problems";
import { fonts, Text } from "../apple/text";
import { callDevice, openCamera, startSound, stop } from "./call-device";
import { DarkColours, useColours } from "./look";
import { Button, Card, Input, PageTitle, Problem, Words } from "./parts";
import type { Icon } from "./parts";
import { readCaller, saveCaller } from "./storage";

/** The family call, as on the website (components/calls/phone-call.tsx). */

const GAP = 8;
const CAMERA_WAIT = 5_000;
/** The red of the website's Leave button. */
const LEAVE = "#b91c1c";

const ENDINGS: Partial<Record<CallStatus, string>> = {
  full: "The call is full. Try again when someone leaves.",
  ended: "The call has ended. Calls stop after four hours.",
};

interface Caller {
  name: string;
  media: MediaStream;
}

function Picture({
  media,
  mirrored,
  onSeen,
}: {
  media: MediaStream;
  mirrored?: boolean;
  onSeen?: () => void;
}) {
  // The address of a stream is React Native's own way to show it.
  const { toURL } = media as MediaStream & { toURL: () => string };
  return (
    <RTCView
      streamURL={toURL.call(media)}
      objectFit="cover"
      mirror={mirrored}
      onDimensionsChange={onSeen}
      style={StyleSheet.absoluteFill}
    />
  );
}

/** Before a call: see your own picture, then join. */
function Lobby({
  name: knownName,
  notice,
  media,
  onMedia,
  onJoin,
}: {
  name: string;
  notice: string;
  media: MediaStream | null;
  onMedia: (media: MediaStream) => void;
  onJoin: (name: string) => void;
}) {
  const colours = useColours();
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = (typedName ?? readCaller() ?? knownName).slice(
    0,
    MAX_NAME_LENGTH,
  );
  const [problem, setProblem] = useState(notice);
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  // A camera that another app holds opens without a word, and stays black.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!media || seen) return;
    const wait = setTimeout(
      () =>
        setProblem(
          "Your picture isn't showing. Close other apps that use the camera, then come back to this page. You can also join without it.",
        ),
      CAMERA_WAIT,
    );
    return () => clearTimeout(wait);
  }, [media, seen]);

  const turnOn = async () => {
    setAsking(true);
    setProblem("");
    try {
      const opened = await openCamera();
      // Nobody's camera stays on after they went to another page.
      if (!here.current) return opened ? stop(opened) : undefined;
      if (opened) onMedia(opened);
      setBlocked(!opened);
      if (!opened) {
        setProblem(
          "The camera or microphone is blocked. Allow both in your settings, then try again.",
        );
      }
    } catch {
      setProblem(
        "The camera or microphone didn't start. Close other apps that use them, then try again.",
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    >
      <PageTitle>Family call</PageTitle>
      <View style={[styles.preview, { backgroundColor: colours.open }]}>
        {media ? (
          <Picture
            media={media}
            mirrored
            onSeen={() => {
              setSeen(true);
              setProblem("");
            }}
          />
        ) : (
          <Words style={styles.centred}>Nobody can see or hear you yet.</Words>
        )}
      </View>
      <Card>
        {media && (
          <View style={styles.field}>
            <Words bold>Your name</Words>
            <Input
              accessibilityLabel="Your name"
              autoComplete="given-name"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChangeText={setTypedName}
            />
          </View>
        )}
        {media ? (
          <Button
            disabled={!name.trim()}
            onPress={() => {
              saveCaller(name.trim());
              onJoin(name.trim());
            }}
          >
            Join the call
          </Button>
        ) : (
          <Button disabled={asking} onPress={() => void turnOn()}>
            Turn on my camera
          </Button>
        )}
        <Problem>{problem}</Problem>
        {blocked && (
          <Button kind="outline" onPress={() => void Linking.openSettings()}>
            Open settings
          </Button>
        )}
        <Words muted>
          Only your family can join. Calls are never recorded.
        </Words>
      </Card>
    </ScrollView>
  );
}

function Tile({
  person,
  media,
  mirrored,
}: {
  person: CallPerson;
  media?: MediaStream;
  mirrored: boolean;
}) {
  const colours = useColours();
  return (
    <View
      accessible
      accessibilityLabel={person.micOn ? person.name : `${person.name}, muted`}
      style={[styles.tile, { backgroundColor: colours.open }]}
    >
      {media && person.cameraOn ? (
        <Picture media={media} mirrored={mirrored} />
      ) : (
        <View style={[styles.initial, { backgroundColor: colours.mine }]}>
          <Text style={[styles.initialText, { color: colours.text }]}>
            {(Array.from(person.name)[0] ?? "?").toUpperCase()}
          </Text>
        </View>
      )}
      <View style={[styles.name, { backgroundColor: colours.background }]}>
        {!person.micOn && <MicOff size={18} color={colours.text} />}
        <Words bold numberOfLines={1} style={styles.shrink}>
          {person.name}
        </Words>
      </View>
    </View>
  );
}

/** Everyone on the call, each as large as the screen allows. */
function Grid({ children }: { children: ReactNode[] }) {
  const [box, setBox] = useState({ width: 9, height: 16 });
  const columns = gridColumns(children.length, box.width, box.height);
  const rows = Math.ceil(children.length / columns);
  return (
    <View
      style={styles.grid}
      onLayout={({ nativeEvent }) => setBox(nativeEvent.layout)}
    >
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={styles.gridRow}>
          {children.slice(row * columns, (row + 1) * columns)}
        </View>
      ))}
    </View>
  );
}

function Control({
  icon: Shape,
  label,
  leave,
  off,
  onPress,
}: {
  icon: Icon;
  label: string;
  leave?: boolean;
  /** The microphone or camera is off, so the button stands out. */
  off?: boolean;
  onPress: () => void;
}) {
  const colours = useColours();
  const color = off ? colours.background : colours.text;
  const back = off ? colours.text : leave ? LEAVE : colours.open;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.control, { backgroundColor: back }]}
    >
      <Shape size={22} color={color} />
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={[styles.controlLabel, { color }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const noCall = () => EMPTY_CALL;
const noSubscription = () => () => {};

function useCall(caller: Caller, onSignedOut: () => void) {
  const [client, setClient] = useState<CallClient | null>(null);
  useEffect(() => {
    const next = new CallClient(
      { role: "person", ...caller },
      callDevice(onSignedOut),
    );
    setClient(next);
    return () => next.leave();
  }, [caller, onSignedOut]);
  const call = useSyncExternalStore(
    client?.subscribe ?? noSubscription,
    client?.getSnapshot ?? noCall,
  );
  return { call, client };
}

function OnCall({
  caller,
  keepScreenOn,
  onLeave,
  onSignedOut,
}: {
  caller: Caller;
  keepScreenOn: boolean;
  onLeave: (notice?: string) => void;
  onSignedOut: () => void;
}) {
  const { name, media } = caller;
  const insets = useSafeAreaInsets();
  const { call, client } = useCall(caller, onSignedOut);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const { status, problem, roster, id, streams } = call;

  useEffect(() => startSound(keepScreenOn), [keepScreenOn]);
  // Phones take the camera from an app that isn't showing, and Android never
  // gives it back by itself. The others see the name until then.
  useEffect(() => {
    const change = AppState.addEventListener("change", (state) => {
      if (state === "background") client?.setDevices(micOn, false);
      if (state === "active") client?.setDevices(micOn, cameraOn);
    });
    return () => change.remove();
  }, [client, micOn, cameraOn]);
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onLeave();
      return true;
    });
    return () => back.remove();
  }, [onLeave]);
  const ending = problem ? CALL_PROBLEMS[problem] : ENDINGS[status];
  useEffect(() => {
    if (ending) onLeave(ending);
  }, [ending, onLeave]);

  const change = (mic: boolean, camera: boolean) => {
    setMicOn(mic);
    setCameraOn(camera);
    client?.setDevices(mic, camera);
  };

  const others = roster.people.filter((person) => person.id !== id);
  const tvs = roster.screens;
  return (
    <View
      style={[
        styles.call,
        {
          paddingTop: insets.top + GAP,
          paddingBottom: insets.bottom + GAP,
          paddingLeft: insets.left + GAP,
          paddingRight: insets.right + GAP,
        },
      ]}
    >
      <Words accessibilityLiveRegion="polite" style={styles.centred}>
        {status !== "on-call"
          ? "Connecting"
          : tvs > 0
            ? `Showing on ${tvs} ${tvs === 1 ? "TV" : "TVs"}`
            : others.length === 0
              ? "Waiting for the others"
              : ""}
      </Words>
      <Grid>
        {[
          ...others.map((person) => (
            <Tile
              key={person.id}
              person={person}
              media={streams.get(person.id)}
              mirrored={false}
            />
          )),
          <Tile
            key="self"
            person={{ id: "self", name, micOn, cameraOn, live: true }}
            media={media}
            mirrored
          />,
        ]}
      </Grid>
      <View style={styles.controls}>
        <Control
          icon={micOn ? Mic : MicOff}
          label={micOn ? "Mute" : "Unmute"}
          off={!micOn}
          onPress={() => change(!micOn, cameraOn)}
        />
        <Control
          icon={cameraOn ? Camera : CameraOff}
          label={cameraOn ? "Hide me" : "Show me"}
          off={!cameraOn}
          onPress={() => change(micOn, !cameraOn)}
        />
        <Control
          icon={PhoneOff}
          label="Leave"
          leave
          onPress={() => onLeave()}
        />
      </View>
    </View>
  );
}

export function CallScreen({
  name,
  keepScreenOn,
  onCall,
  onSignedOut,
}: {
  /** What the family calls whoever is signed in. */
  name: string;
  keepScreenOn: boolean;
  /** A call takes the whole screen, without the navigation. */
  onCall: (on: boolean) => void;
  onSignedOut: () => void;
}) {
  const [media, setMedia] = useState<MediaStream | null>(null);
  const [caller, setCaller] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (media) return () => stop(media);
  }, [media]);
  const joined = useMemo(
    () => (caller && media ? { name: caller, media } : null),
    [caller, media],
  );
  const isOn = joined !== null;
  useEffect(() => {
    onCall(isOn);
    return () => onCall(false);
  }, [isOn, onCall]);

  const leave = useCallback((reason = "") => {
    setNotice(reason);
    setCaller(null);
    setMedia(null);
  }, []);

  return joined ? (
    <DarkColours>
      <OnCall
        caller={joined}
        keepScreenOn={keepScreenOn}
        onLeave={leave}
        onSignedOut={onSignedOut}
      />
    </DarkColours>
  ) : (
    <Lobby
      name={name}
      notice={notice}
      media={media}
      onMedia={setMedia}
      onJoin={setCaller}
    />
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    gap: 16,
    padding: 20,
  },
  preview: {
    aspectRatio: 16 / 9,
    justifyContent: "center",
    borderRadius: 14,
    overflow: "hidden",
  },
  centred: { minHeight: 26, textAlign: "center" },
  field: { gap: 8 },
  shrink: { flexShrink: 1 },
  call: { flex: 1, gap: GAP, backgroundColor: "#0c0a09" },
  grid: { flex: 1, gap: GAP },
  gridRow: { flex: 1, flexDirection: "row", gap: GAP },
  tile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    overflow: "hidden",
  },
  initial: {
    width: 88,
    height: 88,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 44,
  },
  initialText: { fontSize: 40, fontFamily: fonts.semibold },
  name: {
    position: "absolute",
    left: 8,
    bottom: 8,
    maxWidth: "90%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 999,
  },
  controls: { flexDirection: "row", justifyContent: "center", gap: GAP },
  control: {
    flex: 1,
    maxWidth: 200,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  controlLabel: { flexShrink: 1, fontSize: 16, fontFamily: fonts.semibold },
});
