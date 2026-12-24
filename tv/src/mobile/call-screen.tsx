import { ScrollView, StyleSheet } from "react-native";
import Video from "lucide-react-native/icons/video";
import { CALL_PATH } from "../../../lib/calls/protocol";
import { HOME_ORIGIN } from "../home";
import { Button, Card, openPage, PageTitle, Words } from "./parts";

/** Calls are still the website's, until this app has a camera of its own. */
export function CallScreen() {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageTitle>Family call</PageTitle>
      <Card
        title="Calls open in your browser for now"
        description="Sign in there the first time. Your camera and microphone stay off until you turn them on."
      >
        <Button icon={Video} onPress={() => openPage(HOME_ORIGIN + CALL_PATH)}>
          Open the family call
        </Button>
        <Words muted>
          Only your family can join. Calls are never recorded.
        </Words>
      </Card>
    </ScrollView>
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
});
