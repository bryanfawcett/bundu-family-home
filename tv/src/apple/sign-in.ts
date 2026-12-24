export type Problem = "expired" | "denied" | "no_family" | "unavailable";
export type Outcome = "signed_in" | Problem;

/** How often a failed check may repeat before the screen gives up. */
const MAX_FAILURES = 5;

/** Waits for the person to approve this TV on their phone. */
export async function waitForApproval(
  interval: number,
  poll: () => Promise<string>,
  wait: (seconds: number) => Promise<void>,
): Promise<Outcome> {
  let failures = 0;
  for (;;) {
    await wait(interval);
    let status: string;
    try {
      status = await poll();
      failures = 0;
    } catch {
      failures += 1;
      if (failures >= MAX_FAILURES) return "unavailable";
      interval += 5;
      continue;
    }
    switch (status) {
      case "signed_in":
      case "expired":
      case "denied":
      case "no_family":
        return status;
      case "slow_down":
        interval += 5;
    }
  }
}
