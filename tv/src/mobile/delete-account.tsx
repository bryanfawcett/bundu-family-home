import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { DELETION, deletionDays } from "../../../lib/family/deletion";
import { Bullets, Button, Card, Problem, Words } from "./parts";
import type { StatusProps } from "./status-cards";
import { useChange, type Change } from "./use-family";

/** The website's (components/settings/delete-account.tsx), in the same words. */
export function DeleteAccount({
  status: { data, failed },
  change,
  onRetry,
}: {
  status: StatusProps["status"];
  change: Change;
  /** Reads again who is signed in, and what they asked. */
  onRetry: () => void;
}) {
  const [step, setStep] = useState<"read" | "sure" | "done">("read");
  const { busy, problem, run } = useChange(change);
  const send = async (method: "POST" | "DELETE") => {
    if (!(await run(method, "deletion"))) return;
    setStep("done");
    onRetry();
  };

  if (!data) {
    return failed ? (
      <Card title="This did not load">
        <Button kind="outline" onPress={onRetry}>
          Try again
        </Button>
      </Card>
    ) : (
      <Words muted>Loading...</Words>
    );
  }

  if (data.askedToDelete) {
    const { asked, doneBy } = deletionDays(data.askedToDelete);
    return (
      <Card title="We got your request">
        <Words accessibilityLiveRegion="polite">
          You asked on {asked}. We delete your account by {doneBy}. Until then
          you can use the app as before, and you can change your mind.
        </Words>
        <Problem>{problem}</Problem>
        <Button
          kind="outline"
          disabled={busy}
          onPress={() => void send("DELETE")}
        >
          Keep my account
        </Button>
      </Card>
    );
  }

  if (step === "sure") {
    return (
      <Card title="Are you sure?">
        <Words accessibilityLiveRegion="polite">{DELETION.sure}</Words>
        <Problem>{problem}</Problem>
        <View style={styles.buttons}>
          <Button
            kind="destructive"
            disabled={busy}
            onPress={() => void send("POST")}
          >
            Yes, delete my account
          </Button>
          <Button
            kind="outline"
            disabled={busy}
            onPress={() => setStep("read")}
          >
            No, keep it
          </Button>
        </View>
      </Card>
    );
  }

  return (
    <>
      {step === "done" && (
        <Card title="You keep your account">
          <Words accessibilityLiveRegion="polite">
            We don&apos;t delete anything.
          </Words>
        </Card>
      )}
      <Card title="What we delete">
        <Bullets lines={DELETION.goes} />
        <Words>{DELETION.whole}</Words>
      </Card>
      <Card title="What stays">
        <Bullets lines={DELETION.stays} />
      </Card>
      <Card title="How long it takes">
        <Words>{DELETION.how}</Words>
        <Button kind="destructive" onPress={() => setStep("sure")}>
          Delete my account
        </Button>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
});
