import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { widgetsDirectory } from "expo-widgets";
import type { CallNow } from "./call-notice";
import { callActivity } from "./widgets/layouts.ios";

/** The call outside the app: on the lock screen and the island. */

const MARK = require("../../assets/android/notification.png");
/** Calls stop after four hours, and so does what an iPhone shows of them. */
const LONGEST_MS = 4 * 3_600_000;

/** Pictures outside the app come from a folder that both can read. */
async function findMark() {
  const copy = new File(widgetsDirectory, "mark.png");
  if (!copy.exists) {
    const { localUri } = await Asset.fromModule(MARK).downloadAsync();
    if (localUri) new File(localUri).copy(copy);
  }
  return copy.uri;
}

export async function showCall(call: CallNow) {
  const facts = { ...call, mark: await findMark() };
  const until = new Date(call.startedAt + LONGEST_MS);
  const [shown] = callActivity.getInstances();
  if (shown) return shown.update(facts, until);
  callActivity.start(facts, "family.bundu.home://open/call", until);
}

export async function hideCall() {
  await Promise.all(
    callActivity.getInstances().map((shown) => shown.end("immediate")),
  );
}
