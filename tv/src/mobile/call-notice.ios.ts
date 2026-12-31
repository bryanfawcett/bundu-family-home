import type { CallNow } from "./call-notice";
import { callActivity } from "./widgets/layouts.ios";
import { shareMark } from "./widgets/pictures.ios";

/** The call outside the app: on the lock screen and the island. */

/** Calls stop after four hours, and so does what an iPhone shows of them. */
const LONGEST_MS = 4 * 3_600_000;

// In order, or a call that someone just left could still appear.
let last: Promise<void> = Promise.resolve();
const next = (work: () => Promise<void>) =>
  (last = last.catch(() => {}).then(work));

export const showCall = (call: CallNow) =>
  next(async () => {
    const facts = { ...call, mark: await shareMark() };
    const until = new Date(call.startedAt + LONGEST_MS);
    const [shown] = callActivity.getInstances();
    if (shown) await shown.update(facts, until);
    else callActivity.start(facts, "family.bundu.home://open/call", until);
  });

export const hideCall = () =>
  next(async () => {
    await Promise.all(
      callActivity.getInstances().map((shown) => shown.end("immediate")),
    );
  });
