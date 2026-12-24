import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import type { FamilyRoomView } from "../../../lib/family/messages";
import { PHOTO_LONGEST, PHOTO_QUALITY } from "../../../lib/family/photo-size";
import { ImagePlus } from "../icons";
import { Button, IconButton, Sheet, Words } from "./parts";
import { hasReadPhotoReminder, savePhotoReminder } from "./storage";

const PROBLEM = "That picture can't be opened. Try another one.";

/** Both apps keep these copies only for as long as they need them. */
export function forget(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // The phone clears them by itself too.
  }
}

/**
 * Lets someone pick a photo, and gives back a smaller copy. The copy is drawn
 * again, so it has only what can be seen: where, when and with which phone it
 * was taken stay behind on this device.
 */
async function pickPhoto(): Promise<string | undefined> {
  const { assets } = await launchImageLibraryAsync({ mediaTypes: ["images"] });
  const picked = assets?.[0];
  if (!picked) return;
  const { uri, width, height } = picked;
  try {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > PHOTO_LONGEST) {
      context.resize(
        width > height ? { width: PHOTO_LONGEST } : { height: PHOTO_LONGEST },
      );
    }
    const drawn = await context.renderAsync();
    const small = await drawn.saveAsync({
      format: SaveFormat.JPEG,
      compress: PHOTO_QUALITY,
    });
    return small.uri;
  } finally {
    forget(uri);
  }
}

const REMINDER = [
  "Everyone in your family can see it.",
  "Ask the people in it if they are happy with that.",
  "Don't show your address, your school's name or a password.",
  "You can remove it, but someone may already have saved a copy.",
];

/** Picks a photo. A child reads what to think of before their first one. */
export function PhotoPicker({
  me,
  disabled,
  onPick,
  onProblem,
}: {
  me: FamilyRoomView["me"];
  disabled: boolean;
  onPick: (uri: string) => void;
  onProblem: (words: string) => void;
}) {
  const [reminding, setReminding] = useState(false);
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    onProblem("");
    setBusy(true);
    try {
      const photo = await pickPhoto();
      if (photo) onPick(photo);
    } catch {
      onProblem(PROBLEM);
    } finally {
      setBusy(false);
      // iPhones show the photos over the reminder, so it goes last.
      setReminding(false);
    }
  };

  return (
    <>
      <IconButton
        icon={ImagePlus}
        label="Send a photo"
        disabled={disabled || busy}
        onPress={() =>
          me.isGuardian || hasReadPhotoReminder(me.id)
            ? void choose()
            : setReminding(true)
        }
      />
      {reminding && (
        <Sheet
          title="Before you send a photo"
          onClose={() => setReminding(false)}
        >
          {REMINDER.map((line) => (
            <View key={line} style={styles.bullet}>
              <Words>{"\u2022"}</Words>
              <Words style={styles.fill}>{line}</Words>
            </View>
          ))}
          <Words>Not sure? Ask a parent first.</Words>
          <View style={styles.buttons}>
            <Button
              disabled={busy}
              onPress={() => {
                savePhotoReminder(me.id);
                void choose();
              }}
              style={styles.fill}
            >
              Choose a photo
            </Button>
            <Button
              kind="outline"
              onPress={() => setReminding(false)}
              style={styles.fill}
            >
              Go back
            </Button>
          </View>
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bullet: { flexDirection: "row", gap: 10 },
  buttons: { flexDirection: "row", gap: 9 },
});
