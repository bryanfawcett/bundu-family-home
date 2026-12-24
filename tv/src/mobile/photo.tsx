import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { wordsOf, type FamilyMessage } from "../../../lib/family/messages";
import { X } from "../icons";
import { photoSource } from "./api";
import { DarkColours } from "./look";
import { IconButton, Words } from "./parts";

/** The most room a photo takes in the chat. */
const WIDTH = 250;
const HEIGHT = 300;

/** A message's photo. Its place is kept while it loads. */
export function MessagePhoto({
  message: { photo, author },
  onPress,
  onHold,
}: {
  message: FamilyMessage;
  onPress?: () => void;
  onHold?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  if (!photo) return null;
  const scale = Math.min(WIDTH / photo.width, HEIGHT / photo.height, 1);
  const size = { width: photo.width * scale, height: photo.height * scale };
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo from ${author.name}`}
      disabled={!onPress}
      onPress={onPress}
      onLongPress={onHold}
      style={[styles.photo, size]}
    >
      <Image
        source={photoSource(photo)}
        onError={() => setFailed(true)}
        onLoad={() => setFailed(false)}
        style={StyleSheet.absoluteFill}
      />
      {failed && (
        <Words style={styles.failed}>The photo didn&apos;t load.</Words>
      )}
    </Pressable>
  );
}

/** One photo over the whole screen. Two fingers make it larger on Apple's. */
export function PhotoViewer({
  message,
  onClose,
}: {
  message: FamilyMessage;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const words = wordsOf(message);
  if (!message.photo) return null;
  return (
    <Modal
      animationType="fade"
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={onClose}
    >
      <DarkColours>
        <View style={styles.viewer}>
          <ScrollView
            maximumZoomScale={4}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          >
            <Image
              accessible
              accessibilityLabel={`Photo from ${message.author.name}`}
              source={photoSource(message.photo)}
              resizeMode="contain"
              style={{ width, height }}
            />
          </ScrollView>
          <IconButton
            raised
            icon={X}
            label="Close the photo"
            onPress={onClose}
            style={[styles.close, { top: insets.top + 7 }]}
          />
          {words !== "" && (
            <Words
              style={[styles.words, { paddingBottom: insets.bottom + 14 }]}
            >
              {words}
            </Words>
          )}
        </View>
      </DarkColours>
    </Modal>
  );
}

const styles = StyleSheet.create({
  photo: {
    maxWidth: "100%",
    marginVertical: 5,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#80808040",
  },
  failed: { padding: 14 },
  viewer: { flex: 1, backgroundColor: "#000000" },
  close: { position: "absolute", right: 14 },
  words: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: 21,
    backgroundColor: "#00000099",
  },
});
